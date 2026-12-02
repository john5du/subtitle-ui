package app

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"subtitle-ui/backend/internal/domain"
)

// OpRecord is an extended operation log write.
type OpRecord struct {
	Action     string
	VideoID    string
	TargetPath string
	BackupPath string
	Status     string
	Message    string
	Source     string
	Tool       string
	OpGroup    string
	Meta       map[string]any
}

// OpAudit overrides source/tool for subsequent recordOp/recordOpEx on this call stack
// when passed via WithOpAudit into service methods.
type OpAudit struct {
	Source string
	Tool   string
}

type opAuditKey struct{}

// WithOpAudit attaches MCP/REST audit metadata to ctx for recordOp.
func WithOpAudit(ctx context.Context, source, tool string) context.Context {
	if ctx == nil {
		ctx = context.Background()
	}
	return context.WithValue(ctx, opAuditKey{}, OpAudit{Source: source, Tool: tool})
}

func opAuditFrom(ctx context.Context) OpAudit {
	if ctx == nil {
		return OpAudit{}
	}
	if a, ok := ctx.Value(opAuditKey{}).(OpAudit); ok {
		return a
	}
	return OpAudit{}
}

func (s *Service) ListLogsPage(page int, pageSize int) (domain.OperationLogPage, error) {
	return s.ListLogsPageFiltered(page, pageSize, domain.OperationLogFilter{})
}

func (s *Service) ListLogsPageFiltered(page int, pageSize int, filter domain.OperationLogFilter) (domain.OperationLogPage, error) {
	if page <= 0 {
		page = 1
	}
	if pageSize <= 0 {
		pageSize = defaultLogPageSize
	}
	if pageSize > 200 {
		pageSize = 200
	}

	logs, total, err := s.store.ListLogsFiltered(page, pageSize, filter)
	if err != nil {
		return domain.OperationLogPage{}, err
	}

	totalPages := 0
	if total > 0 {
		totalPages = (total + pageSize - 1) / pageSize
	}

	return domain.OperationLogPage{
		Items:      logs,
		Total:      total,
		Page:       page,
		PageSize:   pageSize,
		TotalPages: totalPages,
	}, nil
}

func (s *Service) ListLogs(limit int) []domain.OperationLog {
	if limit <= 0 {
		limit = 50
	}
	page, err := s.ListLogsPage(1, limit)
	if err != nil {
		log.Printf("list operation logs failed: %v", err)
		return nil
	}
	return page.Items
}

func (s *Service) GetOperationLog(id string) (domain.OperationLog, error) {
	entry, err := s.store.GetLog(id)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return domain.OperationLog{}, ErrNotFound
		}
		return domain.OperationLog{}, err
	}
	return entry, nil
}

func (s *Service) ListLogActions() ([]string, error) {
	return s.store.DistinctLogActions()
}

func (s *Service) ClearLogs() error {
	if err := s.store.ClearLogs(); err != nil {
		s.recordOp("clear_logs", systemOperationVideoID, "", "", "error", err.Error())
		return err
	}
	s.recordOp("clear_logs", systemOperationVideoID, "", "", "ok", "operation logs cleared")
	return nil
}

// ClearLogsByAction deletes logs of one action. An empty action clears every log.
func (s *Service) ClearLogsByAction(action string) error {
	action, err := normalizeLogAction(action)
	if err != nil {
		return err
	}
	if action == "" {
		return s.ClearLogs()
	}
	n, err := s.store.ClearLogsFiltered(domain.OperationLogFilter{Action: action})
	if err != nil {
		s.recordOpEx(OpRecord{
			Action:  "clear_logs",
			VideoID: systemOperationVideoID,
			Status:  "error",
			Message: err.Error(),
			Meta:    map[string]any{"action": action},
		})
		return err
	}
	s.recordOpEx(OpRecord{
		Action:  "clear_logs",
		VideoID: systemOperationVideoID,
		Status:  "ok",
		Message: fmt.Sprintf("deleted=%d action=%s", n, action),
		Meta:    map[string]any{"deleted": n, "action": action},
	})
	return nil
}

// ClearLogsOlderThanDays deletes logs older than keepDays (minimum 1 day retained window for “older than”).
// keepDays=0 means delete all then write clear_logs marker (same as ClearLogs for full wipe via before=now).
func (s *Service) ClearLogsOlderThanDays(keepDays int) (domain.ClearLogsResult, error) {
	return s.ClearLogsOlderThanDaysCtx(context.Background(), keepDays)
}

func (s *Service) ClearLogsOlderThanDaysCtx(ctx context.Context, keepDays int) (domain.ClearLogsResult, error) {
	return s.ClearLogsOlderThanFilteredCtx(ctx, keepDays, "")
}

// ClearLogsOlderThanFilteredCtx deletes logs older than keepDays, optionally limited to one action.
// An empty action deletes every action. keepDays=0 deletes the matching set.
func (s *Service) ClearLogsOlderThanFilteredCtx(ctx context.Context, keepDays int, action string) (domain.ClearLogsResult, error) {
	action, err := normalizeLogAction(action)
	if err != nil {
		return domain.ClearLogsResult{}, err
	}
	before, err := logsCutoff(keepDays)
	if err != nil {
		return domain.ClearLogsResult{}, err
	}
	n, err := s.store.ClearLogsBeforeFiltered(before, domain.OperationLogFilter{Action: action})
	if err != nil {
		s.recordOpExCtx(ctx, OpRecord{
			Action:  "clear_logs",
			VideoID: systemOperationVideoID,
			Status:  "error",
			Message: err.Error(),
			Meta:    clearLogsMeta(0, keepDays, action),
		})
		return domain.ClearLogsResult{}, err
	}
	message := fmt.Sprintf("deleted=%d keepDays=%d", n, keepDays)
	if action != "" {
		message += " action=" + action
	}
	s.recordOpExCtx(ctx, OpRecord{
		Action:  "clear_logs",
		VideoID: systemOperationVideoID,
		Status:  "ok",
		Message: message,
		Meta:    clearLogsMeta(n, keepDays, action),
	})
	return domain.ClearLogsResult{Deleted: n}, nil
}

// CountLogsOlderThanDays returns how many logs would be deleted for keepDays.
func (s *Service) CountLogsOlderThanDays(keepDays int) (int, error) {
	return s.CountLogsOlderThanFiltered(keepDays, "")
}

// CountLogsOlderThanFiltered counts logs that ClearLogsOlderThanFilteredCtx would delete.
func (s *Service) CountLogsOlderThanFiltered(keepDays int, action string) (int, error) {
	action, err := normalizeLogAction(action)
	if err != nil {
		return 0, err
	}
	before, err := logsCutoff(keepDays)
	if err != nil {
		return 0, err
	}
	return s.store.CountLogsBeforeFiltered(before, domain.OperationLogFilter{Action: action})
}

func logsCutoff(keepDays int) (time.Time, error) {
	if keepDays < 0 {
		return time.Time{}, fmt.Errorf("%w: keepDays must be >= 0", ErrBadRequest)
	}
	if keepDays == 0 {
		return time.Now().UTC().Add(time.Second), nil
	}
	return time.Now().UTC().AddDate(0, 0, -keepDays), nil
}

func clearLogsMeta(deleted int, keepDays int, action string) map[string]any {
	meta := map[string]any{"deleted": deleted, "keepDays": keepDays}
	if action != "" {
		meta["action"] = action
	}
	return meta
}

func normalizeLogAction(action string) (string, error) {
	action = strings.TrimSpace(action)
	if len(action) > 64 {
		return "", fmt.Errorf("%w: action is too long", ErrBadRequest)
	}
	return action, nil
}

// recordOp appends a domain operation log row for user-facing audit.
// Pass context via recordOpCtx when MCP/source attribution is needed.
func (s *Service) recordOp(action, videoID, targetPath, backupPath, status, message string) {
	s.recordOpEx(OpRecord{
		Action:     action,
		VideoID:    videoID,
		TargetPath: targetPath,
		BackupPath: backupPath,
		Status:     status,
		Message:    message,
		Source:     domain.OpSourceREST,
	})
}

func (s *Service) recordOpCtx(ctx context.Context, action, videoID, targetPath, backupPath, status, message string) {
	audit := opAuditFrom(ctx)
	source := audit.Source
	if source == "" {
		source = domain.OpSourceREST
	}
	s.recordOpEx(OpRecord{
		Action:     action,
		VideoID:    videoID,
		TargetPath: targetPath,
		BackupPath: backupPath,
		Status:     status,
		Message:    message,
		Source:     source,
		Tool:       audit.Tool,
	})
}

func (s *Service) recordOpExCtx(ctx context.Context, rec OpRecord) string {
	audit := opAuditFrom(ctx)
	if rec.Source == "" {
		if audit.Source != "" {
			rec.Source = audit.Source
		} else {
			rec.Source = domain.OpSourceREST
		}
	}
	if rec.Tool == "" {
		rec.Tool = audit.Tool
	}
	return s.recordOpEx(rec)
}

// recordOpEx appends an extended operation log and returns its id (empty on failure).
func (s *Service) recordOpEx(rec OpRecord) string {
	videoID := rec.VideoID
	if videoID == "" {
		videoID = systemOperationVideoID
	}
	status := rec.Status
	if status == "" {
		status = "ok"
	}
	source := rec.Source
	if source == "" {
		source = domain.OpSourceREST
	}
	meta := ""
	if len(rec.Meta) > 0 {
		if raw, err := json.Marshal(rec.Meta); err == nil {
			meta = string(raw)
		}
	}
	seed := fmt.Sprintf("%s-%s-%s-%d", rec.Action, videoID, rec.TargetPath, time.Now().UnixNano())
	id := makeID(seed)
	if err := s.store.AppendLog(domain.OperationLog{
		ID:         id,
		Timestamp:  time.Now().UTC(),
		Action:     rec.Action,
		VideoID:    videoID,
		TargetPath: rec.TargetPath,
		BackupPath: rec.BackupPath,
		Status:     status,
		Message:    rec.Message,
		Source:     source,
		Tool:       rec.Tool,
		OpGroup:    rec.OpGroup,
		Meta:       meta,
	}); err != nil {
		log.Printf("append operation log failed id=%s action=%s err=%v", id, rec.Action, err)
		return ""
	}
	return id
}
