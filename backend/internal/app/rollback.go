package app

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/subtitle"
)

var ErrRollbackConflict = errors.New("rollback conflict")

// RollbackOperation restores state for a successful prior operation log.
func (s *Service) RollbackOperation(opID string) (domain.RollbackResult, error) {
	return s.RollbackOperationCtx(context.Background(), opID)
}

func (s *Service) RollbackOperationCtx(ctx context.Context, opID string) (domain.RollbackResult, error) {
	opID = strings.TrimSpace(opID)
	if opID == "" {
		return domain.RollbackResult{}, fmt.Errorf("%w: missing opId", ErrBadRequest)
	}
	log, err := s.store.GetLog(opID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return domain.RollbackResult{}, ErrNotFound
		}
		return domain.RollbackResult{}, err
	}
	if log.Status != "ok" {
		return domain.RollbackResult{}, fmt.Errorf("%w: only successful operations can be rolled back (status=%s)", ErrBadRequest, log.Status)
	}
	if log.Action == "rollback" {
		return domain.RollbackResult{}, fmt.Errorf("%w: cannot rollback a rollback entry", ErrBadRequest)
	}

	// Serialize with other subtitle disk+DB mutations for this video.
	videoID := strings.TrimSpace(log.VideoID)
	if videoID != "" && videoID != systemOperationVideoID {
		mu := s.lockVideo(videoID)
		mu.Lock()
		defer mu.Unlock()
	}

	meta := parseOpMeta(log.Meta)
	result := domain.RollbackResult{OpID: log.ID, Action: log.Action, BackupPath: log.BackupPath}
	change, message, err := rollbackFileChange(log, meta)
	if err != nil {
		return result, err
	}
	if err := s.validateRollbackFileChange(change, log, stringMeta(meta, "afterVersion")); err != nil {
		return result, err
	}

	// Save the current file so a failed index update can undo the rollback itself.
	reverse := subtitleFileChange{from: change.to, to: change.from}
	if change.to != "" {
		reverse.backup, err = subtitle.BackupFile(change.to)
		if err != nil {
			return result, fmt.Errorf("backup before rollback: %w", err)
		}
	}
	if err := change.undo(); err != nil {
		s.recordOpCtx(ctx, "rollback", videoID, log.TargetPath, reverse.backup, "error", err.Error())
		return result, err
	}

	result.RestoredPath = change.from
	if !sameFilePath(change.from, change.to) {
		result.RemovedPath = change.to
	}
	result.Message = message
	if videoID != "" && videoID != systemOperationVideoID {
		var overrides map[string]subtitleSourceOverride
		if source := stringMeta(meta, "fromSource"); change.from != "" && source != "" {
			overrides = map[string]subtitleSourceOverride{
				subtitleSourceOverrideKey(change.from): {Source: source, SourceDetail: stringMeta(meta, "fromSourceDetail")},
			}
		}
		if _, _, err := s.refreshVideoSubtitles(videoID, change.from, overrides); err != nil {
			err = undoFailedSubtitleChange(fmt.Errorf("refresh after rollback: %w", err), reverse)
			s.recordOpCtx(ctx, "rollback", videoID, log.TargetPath, reverse.backup, "error", err.Error())
			return result, err
		}
		s.notifyJellyfinAfterSubtitleChange(videoID)
	}

	result.OK = true
	rollbackID := s.recordOpExCtx(ctx, OpRecord{
		Action:     "rollback",
		VideoID:    log.VideoID,
		TargetPath: log.TargetPath,
		BackupPath: log.BackupPath,
		Status:     "ok",
		Message:    fmt.Sprintf("ref=%s action=%s", log.ID, log.Action),
		Meta: map[string]any{
			"refOpId":      log.ID,
			"refAction":    log.Action,
			"restoredPath": result.RestoredPath,
			"removedPath":  result.RemovedPath,
		},
	})
	result.RollbackLogID = rollbackID
	return result, nil
}

// resolveReplacePaths picks restore (from) and optional remove (to) paths for replace logs.
func resolveReplacePaths(log domain.OperationLog, meta map[string]any) (fromPath, toPath string) {
	fromPath = stringMeta(meta, "fromPath")
	toPath = stringMeta(meta, "toPath")
	if toPath == "" {
		toPath = log.TargetPath
	}
	if fromPath == "" && log.BackupPath != "" {
		fromPath = subtitle.SourcePathFromBackup(log.BackupPath)
	}
	if fromPath == "" {
		fromPath = log.TargetPath
	}
	// When from was inferred from backup and differs from target, target is the post-replace path.
	if toPath == "" {
		toPath = log.TargetPath
	}
	return fromPath, toPath
}

// resolveNormalizePaths picks original and renamed paths for normalize logs.
func resolveNormalizePaths(log domain.OperationLog, meta map[string]any) (fromPath, toPath string) {
	fromPath = stringMeta(meta, "fromPath")
	toPath = stringMeta(meta, "toPath")
	if toPath == "" {
		toPath = stringMeta(meta, "to")
	}
	// New logs: TargetPath is toPath. Old logs without meta: TargetPath is also toPath.
	if toPath == "" {
		toPath = log.TargetPath
	}
	if fromPath == "" && log.BackupPath != "" {
		fromPath = subtitle.SourcePathFromBackup(log.BackupPath)
	}
	if fromPath == "" {
		// Last resort: cannot rename back; restore content onto target only.
		fromPath = log.TargetPath
	}
	return fromPath, toPath
}

func rollbackFileChange(log domain.OperationLog, meta map[string]any) (subtitleFileChange, string, error) {
	change := subtitleFileChange{backup: log.BackupPath}
	var message string
	switch log.Action {
	case "delete":
		change.from = log.TargetPath
		message = "restored deleted subtitle from backup"
	case "offset":
		change.from, change.to = log.TargetPath, log.TargetPath
		message = "restored file content from backup"
	case "replace", "download_replace":
		change.from, change.to = resolveReplacePaths(log, meta)
		message = "restored replaced subtitle from backup"
	case "normalize":
		change.from, change.to = resolveNormalizePaths(log, meta)
		message = "restored normalize rename from backup"
	case "upload", "download":
		change.to = log.TargetPath
		message = "removed installed subtitle"
		if change.backup != "" {
			change.from, change.to = resolveReplacePaths(log, meta)
			message = "restored replaced subtitle from backup"
		}
	case "convert":
		change.to = stringMeta(meta, "generatedPath")
		if change.to == "" {
			change.to = log.TargetPath
			if strings.EqualFold(filepath.Ext(change.to), ".srt") {
				change.to = strings.TrimSuffix(change.to, filepath.Ext(change.to)) + ".ass"
			}
		}
		message = "removed converted ASS"
	default:
		return change, "", fmt.Errorf("%w: rollback not supported for action %q", ErrBadRequest, log.Action)
	}
	if (log.Action == "delete" && change.from == "") || (log.Action != "delete" && change.to == "") {
		return change, "", fmt.Errorf("%w: missing subtitle path for rollback", ErrBadRequest)
	}
	if change.from == "" && (log.Action == "normalize" || log.Action == "replace" || log.Action == "download_replace") {
		return change, "", fmt.Errorf("%w: missing original subtitle path for rollback", ErrBadRequest)
	}
	return change, message, nil
}

func (s *Service) validateRollbackFileChange(change subtitleFileChange, log domain.OperationLog, version string) error {
	for _, target := range []string{change.from, change.to, change.backup} {
		if target != "" && !s.isWithinMediaRoots(target) {
			return ErrUnsafePath
		}
	}
	if change.from != "" {
		if change.backup == "" {
			return fmt.Errorf("%w: no backup_path on operation", ErrBadRequest)
		}
		info, err := os.Lstat(change.backup)
		if errors.Is(err, os.ErrNotExist) {
			return fmt.Errorf("%w: backup file missing: %s", ErrNotFound, change.backup)
		}
		if err != nil {
			return err
		}
		if !info.Mode().IsRegular() {
			return fmt.Errorf("%w: backup is no longer a regular file", ErrRollbackConflict)
		}
		if !sameFilePath(change.from, change.to) {
			if _, err := os.Lstat(change.from); err == nil {
				return fmt.Errorf("%w: original subtitle path is occupied", ErrRollbackConflict)
			} else if !errors.Is(err, os.ErrNotExist) {
				return err
			}
		}
	}
	if change.to == "" {
		return nil
	}

	info, err := os.Lstat(change.to)
	if errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("%w: expected subtitle is missing", ErrRollbackConflict)
	}
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() {
		return fmt.Errorf("%w: expected subtitle is no longer a regular file", ErrRollbackConflict)
	}
	if version == "" {
		version, err = legacyRollbackVersion(change, log)
		if err != nil {
			return err
		}
	}
	current, err := subtitleFileVersion(change.to)
	if err != nil {
		return err
	}
	if current != version {
		return fmt.Errorf("%w: subtitle changed after the operation", ErrRollbackConflict)
	}
	return nil
}

func legacyRollbackVersion(change subtitleFileChange, log domain.OperationLog) (string, error) {
	switch log.Action {
	case "normalize":
		// Renaming retained the contents saved in the backup.
		return subtitleFileVersion(change.backup)
	case "offset":
		offset, err := strconv.Atoi(strings.TrimPrefix(log.Message, "offset_ms="))
		if err == nil && offset != 0 {
			backup, err := os.ReadFile(change.backup)
			if err != nil {
				return "", err
			}
			shifted, err := subtitle.OffsetTimingBytes(backup, filepath.Ext(change.to), offset)
			if err == nil {
				return subtitleContentVersion(shifted), nil
			}
		}
	}
	return "", fmt.Errorf("%w: this operation did not record the resulting file version", ErrRollbackConflict)
}

func fileExists(path string) bool {
	st, err := os.Stat(path)
	return err == nil && !st.IsDir()
}

func parseOpMeta(raw string) map[string]any {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}
	var m map[string]any
	if err := json.Unmarshal([]byte(raw), &m); err != nil {
		return nil
	}
	return m
}

func stringMeta(m map[string]any, key string) string {
	if m == nil {
		return ""
	}
	v, ok := m[key]
	if !ok || v == nil {
		return ""
	}
	switch t := v.(type) {
	case string:
		return t
	default:
		return fmt.Sprint(t)
	}
}
