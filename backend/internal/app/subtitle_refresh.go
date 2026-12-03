package app

import (
	"database/sql"
	"errors"
	"path/filepath"
	"strings"
	"time"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/idhash"
	"subtitle-ui/backend/internal/subtitle"
)

func (s *Service) refreshVideoSubtitles(videoID string, targetPath string, sourceOverrides map[string]subtitleSourceOverride) (domain.Video, domain.Subtitle, error) {
	if s != nil && s.refreshSubtitlesHook != nil {
		return s.refreshSubtitlesHook(videoID, targetPath, sourceOverrides)
	}
	video, found, err := s.store.GetVideo(videoID)
	if err != nil {
		return domain.Video{}, domain.Subtitle{}, err
	}
	if !found {
		return domain.Video{}, domain.Subtitle{}, ErrNotFound
	}

	subs, err := s.scanner.ScanSubtitlesForVideo(video.Path)
	if err != nil {
		return domain.Video{}, domain.Subtitle{}, err
	}
	explicitSourcePaths := applySubtitleSourceOverrides(subs, sourceOverrides)

	targetIndex := -1
	if targetPath != "" {
		for i := range subs {
			if sameFilePath(subs[i].Path, targetPath) {
				targetIndex = i
				break
			}
		}
		if targetIndex < 0 {
			return domain.Video{}, domain.Subtitle{}, ErrNotFound
		}
	}

	video.UpdatedAt = time.Now().UTC()
	video.Subtitles, err = s.store.ReplaceVideoSubtitles(videoID, subs, video.UpdatedAt, explicitSourcePaths)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.Video{}, domain.Subtitle{}, ErrNotFound
	}
	if err != nil {
		return domain.Video{}, domain.Subtitle{}, err
	}
	if targetIndex < 0 {
		return video, domain.Subtitle{}, nil
	}
	return video, video.Subtitles[targetIndex], nil
}

func applySubtitleSourceOverrides(subtitles []domain.Subtitle, overrides map[string]subtitleSourceOverride) []string {
	if len(overrides) == 0 {
		return nil
	}
	var paths []string
	for i := range subtitles {
		override, ok := overrides[subtitleSourceOverrideKey(subtitles[i].Path)]
		if !ok {
			continue
		}
		subtitles[i].Source = override.Source
		subtitles[i].SourceDetail = strings.TrimSpace(override.SourceDetail)
		paths = append(paths, subtitles[i].Path)
	}
	return paths
}

func subtitleSourceOverrideKey(pathValue string) string {
	normalized := filepath.Clean(strings.TrimSpace(pathValue))
	normalized = strings.ReplaceAll(normalized, "\\", "/")
	return strings.ToLower(normalized)
}

func subtitleSourceDetailFromUpload(uploadName string, targetPath string) string {
	cleanUploadName := strings.ReplaceAll(strings.TrimSpace(uploadName), "\\", "/")
	detail := strings.TrimSpace(filepath.Base(cleanUploadName))
	if detail != "" && detail != "." {
		return detail
	}
	return filepath.Base(targetPath)
}

func findSubtitle(subtitles []domain.Subtitle, subtitleID string) (domain.Subtitle, bool) {
	for _, sub := range subtitles {
		if sub.ID == subtitleID {
			return sub, true
		}
	}
	return domain.Subtitle{}, false
}

func makeID(s string) string {
	return idhash.FromString(s)
}

func errorString(err error) string {
	if err == nil {
		return ""
	}
	return err.Error()
}

func (s *Service) isWithinMediaRoots(targetPath string) bool {
	if subtitle.EnsureWithinRoot(s.cfg.MovieMediaRoot, targetPath) {
		return true
	}
	return subtitle.EnsureWithinRoot(s.cfg.TVMediaRoot, targetPath)
}
