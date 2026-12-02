package store

import (
	"database/sql"
	"strings"
	"time"

	"subtitle-ui/backend/internal/domain"
)

func (s *Store) AppendLog(log domain.OperationLog) error {
	_, err := s.exec(
		`INSERT INTO operation_logs(id, timestamp, action, video_id, target_path, backup_path, status, message, source, tool, op_group, meta)
VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		log.ID,
		log.Timestamp.UTC().Format(time.RFC3339Nano),
		log.Action,
		log.VideoID,
		log.TargetPath,
		log.BackupPath,
		log.Status,
		log.Message,
		log.Source,
		log.Tool,
		log.OpGroup,
		log.Meta,
	)
	return err
}

func (s *Store) GetLog(id string) (domain.OperationLog, error) {
	id = strings.TrimSpace(id)
	if id == "" {
		return domain.OperationLog{}, sql.ErrNoRows
	}
	row := s.queryRow(
		`SELECT id, timestamp, action, video_id, target_path, backup_path, status, message, source, tool, op_group, meta
FROM operation_logs WHERE id = ?`,
		id,
	)
	return scanOperationLog(row)
}

func (s *Store) ListLogs(page int, pageSize int) ([]domain.OperationLog, int, error) {
	return s.ListLogsFiltered(page, pageSize, domain.OperationLogFilter{})
}

func (s *Store) ListLogsFiltered(page int, pageSize int, filter domain.OperationLogFilter) ([]domain.OperationLog, int, error) {
	if page <= 0 {
		page = 1
	}
	if pageSize <= 0 {
		pageSize = 8
	}
	if pageSize > 200 {
		pageSize = 200
	}

	where, args := buildLogFilter(filter)
	countSQL := `SELECT COUNT(1) FROM operation_logs` + where
	total, err := s.countByQuery(countSQL, args)
	if err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * pageSize
	listSQL := `SELECT id, timestamp, action, video_id, target_path, backup_path, status, message, source, tool, op_group, meta
FROM operation_logs` + where + ` ORDER BY timestamp DESC, id DESC LIMIT ? OFFSET ?`
	listArgs := append(append([]any{}, args...), pageSize, offset)
	rows, err := s.query(listSQL, listArgs...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	out := make([]domain.OperationLog, 0, pageSize)
	for rows.Next() {
		log, err := scanOperationLog(rows)
		if err != nil {
			return nil, 0, err
		}
		out = append(out, log)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, err
	}
	return out, total, nil
}

func (s *Store) ClearLogs() error {
	_, err := s.ClearLogsFiltered(domain.OperationLogFilter{})
	return err
}

// ClearLogsFiltered deletes rows matching filter. An empty filter deletes every log.
func (s *Store) ClearLogsFiltered(filter domain.OperationLogFilter) (int, error) {
	where, args := buildLogFilter(filter)
	res, err := s.exec(`DELETE FROM operation_logs`+where, args...)
	if err != nil {
		return 0, err
	}
	n, err := res.RowsAffected()
	if err != nil {
		return 0, err
	}
	return int(n), nil
}

// ClearLogsBefore deletes logs with timestamp strictly before before (UTC).
func (s *Store) ClearLogsBefore(before time.Time) (int, error) {
	return s.ClearLogsBeforeFiltered(before, domain.OperationLogFilter{})
}

// ClearLogsBeforeFiltered deletes matching logs with timestamp strictly before before (UTC).
func (s *Store) ClearLogsBeforeFiltered(before time.Time, filter domain.OperationLogFilter) (int, error) {
	where, args := buildLogWhere(filter, &before)
	res, err := s.exec(`DELETE FROM operation_logs`+where, args...)
	if err != nil {
		return 0, err
	}
	n, err := res.RowsAffected()
	if err != nil {
		return 0, err
	}
	return int(n), nil
}

// CountLogsBefore counts rows older than before.
func (s *Store) CountLogsBefore(before time.Time) (int, error) {
	return s.CountLogsBeforeFiltered(before, domain.OperationLogFilter{})
}

// CountLogsBeforeFiltered counts matching rows older than before.
func (s *Store) CountLogsBeforeFiltered(before time.Time, filter domain.OperationLogFilter) (int, error) {
	where, args := buildLogWhere(filter, &before)
	return s.countByQuery(`SELECT COUNT(1) FROM operation_logs`+where, args)
}

// DistinctLogActions returns non-empty action values currently stored, sorted.
func (s *Store) DistinctLogActions() ([]string, error) {
	rows, err := s.query(`SELECT DISTINCT action FROM operation_logs WHERE action <> '' ORDER BY action`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]string, 0)
	for rows.Next() {
		var action string
		if err := rows.Scan(&action); err != nil {
			return nil, err
		}
		action = strings.TrimSpace(action)
		if action == "" {
			continue
		}
		out = append(out, action)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return out, nil
}

type scannable interface {
	Scan(dest ...any) error
}

func scanOperationLog(row scannable) (domain.OperationLog, error) {
	var (
		log       domain.OperationLog
		timeValue string
	)
	if err := row.Scan(
		&log.ID,
		&timeValue,
		&log.Action,
		&log.VideoID,
		&log.TargetPath,
		&log.BackupPath,
		&log.Status,
		&log.Message,
		&log.Source,
		&log.Tool,
		&log.OpGroup,
		&log.Meta,
	); err != nil {
		return domain.OperationLog{}, err
	}
	log.Timestamp = parseStoredTime(timeValue)
	return log, nil
}

func buildLogFilter(filter domain.OperationLogFilter) (string, []any) {
	return buildLogWhere(filter, nil)
}

func buildLogWhere(filter domain.OperationLogFilter, before *time.Time) (string, []any) {
	var parts []string
	var args []any
	if v := strings.TrimSpace(filter.Action); v != "" {
		parts = append(parts, `action = ?`)
		args = append(args, v)
	}
	if v := strings.TrimSpace(filter.VideoID); v != "" {
		parts = append(parts, `video_id = ?`)
		args = append(args, v)
	}
	if v := strings.TrimSpace(filter.Source); v != "" {
		parts = append(parts, `source = ?`)
		args = append(args, v)
	}
	if v := strings.TrimSpace(filter.Tool); v != "" {
		parts = append(parts, `tool = ?`)
		args = append(args, v)
	}
	if before != nil {
		parts = append(parts, `timestamp < ?`)
		args = append(args, before.UTC().Format(time.RFC3339Nano))
	}
	if len(parts) == 0 {
		return "", nil
	}
	return ` WHERE ` + strings.Join(parts, ` AND `), args
}
