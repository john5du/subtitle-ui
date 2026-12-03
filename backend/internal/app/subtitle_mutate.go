package app

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/subtitle"
)

func (s *Service) ConvertSubtitleToASS(videoID string, subtitleID string, options SubtitleConvertOptions) (domain.Subtitle, error) {
	return s.ConvertSubtitleToASSCtx(context.Background(), videoID, subtitleID, options)
}

func (s *Service) ConvertSubtitleToASSCtx(ctx context.Context, videoID string, subtitleID string, options SubtitleConvertOptions) (domain.Subtitle, error) {
	mu := s.lockVideo(videoID)
	mu.Lock()
	defer mu.Unlock()

	video, err := s.GetVideo(videoID)
	if err != nil {
		return domain.Subtitle{}, err
	}
	existing, found := findSubtitle(video.Subtitles, subtitleID)
	if !found {
		return domain.Subtitle{}, ErrNotFound
	}
	if !strings.EqualFold(filepath.Ext(existing.Path), ".srt") {
		return domain.Subtitle{}, fmt.Errorf("%w: only srt subtitles can be converted to ass", ErrBadRequest)
	}
	if !s.isWithinMediaRoots(existing.Path) {
		return domain.Subtitle{}, ErrUnsafePath
	}

	targetPath, version, err := s.convertSRTPathToASS(existing.Path, options.SourceEncoding)
	if err != nil {
		s.recordOpCtx(ctx, "convert", videoID, existing.Path, "", "error", err.Error())
		return domain.Subtitle{}, err
	}

	sourceOverrides := map[string]subtitleSourceOverride{
		subtitleSourceOverrideKey(targetPath): {
			Source:       domain.SubtitleSourceGenerated,
			SourceDetail: existing.FileName,
		},
	}
	_, updatedSub, err := s.refreshVideoSubtitles(videoID, targetPath, sourceOverrides)
	if err != nil {
		err = undoFailedSubtitleChange(err, subtitleFileChange{to: targetPath})
		s.recordOpCtx(ctx, "convert", videoID, existing.Path, "", "error", err.Error())
		return domain.Subtitle{}, err
	}

	s.recordSubtitleConversion(ctx, videoID, existing.Path, targetPath, version)
	s.notifyJellyfinAfterSubtitleChange(videoID)
	return updatedSub, nil
}

func (s *Service) recordSubtitleConversion(ctx context.Context, videoID, sourcePath, targetPath, version string) {
	s.recordOpExCtx(ctx, OpRecord{
		Action:     "convert",
		VideoID:    videoID,
		TargetPath: sourcePath,
		Status:     "ok",
		Message:    fmt.Sprintf("generated from %s", filepath.Base(sourcePath)),
		Meta: map[string]any{
			"generatedPath": targetPath,
			"sourcePath":    sourcePath,
			"afterVersion":  version,
		},
	})
}

func (s *Service) convertSRTPathToASS(sourcePath string, sourceEncoding string) (string, string, error) {
	if !strings.EqualFold(filepath.Ext(sourcePath), ".srt") {
		return "", "", fmt.Errorf("%w: only srt subtitles can be converted to ass", ErrBadRequest)
	}
	if !s.isWithinMediaRoots(sourcePath) {
		return "", "", ErrUnsafePath
	}

	cfg, err := s.GetSubtitleConversionConfig()
	if err != nil {
		return "", "", err
	}
	encodingName := strings.TrimSpace(sourceEncoding)
	if encodingName == "" {
		encodingName = cfg.SourceEncodingDefault
	}
	if _, err := subtitle.NormalizeSourceEncoding(encodingName); err != nil {
		return "", "", fmt.Errorf("%w: %s", ErrBadRequest, err.Error())
	}

	sourceData, err := os.ReadFile(sourcePath)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return "", "", ErrNotFound
		}
		return "", "", err
	}
	assData, err := subtitle.ConvertSRTBytesToASS(sourceData, encodingName, cfg.ASSTemplate)
	if err != nil {
		return "", "", fmt.Errorf("%w: %s", ErrBadRequest, err.Error())
	}

	targetPath, err := subtitle.BuildUniqueSiblingSubtitlePath(sourcePath, ".ass")
	if err != nil {
		return "", "", err
	}
	if !s.isWithinMediaRoots(targetPath) {
		return "", "", ErrUnsafePath
	}
	if err := subtitle.WriteFileBytes(assData, targetPath); err != nil {
		return "", "", err
	}
	return targetPath, subtitleContentVersion(assData), nil
}

func (s *Service) OffsetSubtitleTiming(videoID string, subtitleID string, options SubtitleTimingOffsetOptions) (domain.Subtitle, error) {
	return s.OffsetSubtitleTimingCtx(context.Background(), videoID, subtitleID, options)
}

func (s *Service) OffsetSubtitleTimingCtx(ctx context.Context, videoID string, subtitleID string, options SubtitleTimingOffsetOptions) (domain.Subtitle, error) {
	offsetMS := options.OffsetMS
	if offsetMS == 0 {
		return domain.Subtitle{}, fmt.Errorf("%w: offsetMs must not be zero", ErrBadRequest)
	}
	if offsetMS < -subtitle.MaxTimingOffsetMilliseconds || offsetMS > subtitle.MaxTimingOffsetMilliseconds {
		return domain.Subtitle{}, fmt.Errorf("%w: offsetMs must be between -%d and %d", ErrBadRequest, subtitle.MaxTimingOffsetMilliseconds, subtitle.MaxTimingOffsetMilliseconds)
	}

	mu := s.lockVideo(videoID)
	mu.Lock()
	defer mu.Unlock()

	video, err := s.GetVideo(videoID)
	if err != nil {
		return domain.Subtitle{}, err
	}
	existing, found := findSubtitle(video.Subtitles, subtitleID)
	if !found {
		return domain.Subtitle{}, ErrNotFound
	}
	if !s.isWithinMediaRoots(existing.Path) {
		return domain.Subtitle{}, ErrUnsafePath
	}

	sourceData, err := os.ReadFile(existing.Path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return domain.Subtitle{}, ErrNotFound
		}
		return domain.Subtitle{}, err
	}
	shiftedData, err := subtitle.OffsetTimingBytes(sourceData, filepath.Ext(existing.Path), offsetMS)
	if err != nil {
		s.recordOpCtx(ctx, "offset", videoID, existing.Path, "", "error", err.Error())
		return domain.Subtitle{}, fmt.Errorf("%w: %s", ErrBadRequest, err.Error())
	}

	backupPath, err := subtitle.BackupFile(existing.Path)
	if err != nil {
		err = fmt.Errorf("backup before timing offset failed: %w", err)
		s.recordOpCtx(ctx, "offset", videoID, existing.Path, "", "error", err.Error())
		return domain.Subtitle{}, err
	}
	if err := subtitle.WriteFileBytes(shiftedData, existing.Path); err != nil {
		s.recordOpCtx(ctx, "offset", videoID, existing.Path, backupPath, "error", err.Error())
		return domain.Subtitle{}, err
	}

	sourceOverrides := map[string]subtitleSourceOverride{
		subtitleSourceOverrideKey(existing.Path): {
			Source:       existing.Source,
			SourceDetail: existing.SourceDetail,
		},
	}
	_, updatedSub, err := s.refreshVideoSubtitles(videoID, existing.Path, sourceOverrides)
	if err != nil {
		err = undoFailedSubtitleChange(err, subtitleFileChange{from: existing.Path, to: existing.Path, backup: backupPath})
		s.recordOpCtx(ctx, "offset", videoID, existing.Path, backupPath, "error", err.Error())
		return domain.Subtitle{}, err
	}

	s.recordOpExCtx(ctx, OpRecord{
		Action: "offset", VideoID: videoID, TargetPath: existing.Path, BackupPath: backupPath,
		Status: "ok", Message: fmt.Sprintf("offset_ms=%d", offsetMS),
		Meta: map[string]any{
			"afterVersion": subtitleContentVersion(shiftedData), "fromSource": existing.Source, "fromSourceDetail": existing.SourceDetail,
		},
	})
	s.notifyJellyfinAfterSubtitleChange(videoID)
	return updatedSub, nil
}

func (s *Service) DeleteSubtitle(videoID string, subtitleID string) error {
	return s.DeleteSubtitleCtx(context.Background(), videoID, subtitleID)
}

func (s *Service) DeleteSubtitleCtx(ctx context.Context, videoID string, subtitleID string) error {
	mu := s.lockVideo(videoID)
	mu.Lock()
	defer mu.Unlock()

	video, err := s.GetVideo(videoID)
	if err != nil {
		return err
	}
	existing, found := findSubtitle(video.Subtitles, subtitleID)
	if !found {
		return ErrNotFound
	}
	if !s.isWithinMediaRoots(existing.Path) {
		return ErrUnsafePath
	}

	backupPath, err := subtitle.BackupFile(existing.Path)
	if err != nil {
		err = fmt.Errorf("backup before delete failed: %w", err)
		s.recordOpCtx(ctx, "delete", videoID, existing.Path, "", "error", err.Error())
		return err
	}
	if err := os.Remove(existing.Path); err != nil {
		s.recordOpCtx(ctx, "delete", videoID, existing.Path, backupPath, "error", err.Error())
		return err
	}

	_, _, err = s.refreshVideoSubtitles(videoID, "", nil)
	if err != nil {
		err = undoFailedSubtitleChange(err, subtitleFileChange{from: existing.Path, backup: backupPath})
		s.recordOpCtx(ctx, "delete", videoID, existing.Path, backupPath, "error", err.Error())
		return err
	}

	s.recordOpExCtx(ctx, OpRecord{
		Action: "delete", VideoID: videoID, TargetPath: existing.Path, BackupPath: backupPath, Status: "ok",
		Meta: map[string]any{"fromSource": existing.Source, "fromSourceDetail": existing.SourceDetail},
	})
	s.notifyJellyfinAfterSubtitleChange(videoID)
	return nil
}

func (s *Service) ReadSubtitleContent(videoID string, subtitleID string) ([]byte, error) {
	video, err := s.GetVideo(videoID)
	if err != nil {
		return nil, err
	}
	existing, found := findSubtitle(video.Subtitles, subtitleID)
	if !found {
		return nil, ErrNotFound
	}
	if !s.isWithinMediaRoots(existing.Path) {
		return nil, ErrUnsafePath
	}

	data, err := os.ReadFile(existing.Path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return data, nil
}
