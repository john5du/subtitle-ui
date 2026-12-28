package store

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"time"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/subtitle"
)

type VideoFilter struct {
	Query, MediaType, Directory, SeriesKey string
}

func (s *Store) ListFilteredVideos(filter VideoFilter, page, pageSize int, sortBy, sortOrder string) ([]domain.Video, int, error) {
	if page <= 0 {
		page = 1
	}
	if pageSize <= 0 {
		pageSize = 30
	}
	if pageSize > 200 {
		pageSize = 200
	}

	where, args := videoFilterSQL(filter)
	total, err := s.countByQuery(`SELECT COUNT(1) FROM videos`+where, args)
	if err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * pageSize
	query := selectVideo + where + " " + buildVideoOrderBy(sortBy, sortOrder) + ` LIMIT ? OFFSET ?`
	out, err := s.queryVideos(query, append(args, pageSize, offset), true)
	if err != nil {
		return nil, 0, err
	}
	return out, total, nil
}

// ListAllVideosMeta returns every video without attaching subtitle rows.
func (s *Store) ListAllVideosMeta(mediaType string) ([]domain.Video, error) {
	where, args := videoFilterSQL(VideoFilter{MediaType: mediaType})
	return s.queryVideos(selectVideo+where+" "+buildVideoOrderBy("", ""), args, false)
}

// ListSeriesVideos uses the same key as the paged TV library, without a page limit.
func (s *Store) ListSeriesVideos(key string, withSubtitles bool) ([]domain.Video, error) {
	if key == "" {
		return nil, nil
	}
	where, args := videoFilterSQL(VideoFilter{MediaType: domain.MediaTypeTV, SeriesKey: key})
	return s.queryVideos(selectVideo+where+" ORDER BY path", args, withSubtitles)
}

const selectVideo = `SELECT id, path, directory, file_name, title, original_title, year, release_date, imdb_id, tmdb_id, media_type, metadata_source, series_title, series_original_title, series_imdb_id, series_tmdb_id, poster_path, file_size, file_mod_time, scan_fingerprint, updated_at, series_key, series_path, series_title_sort_key, season, episode FROM videos`

func videoFilterSQL(filter VideoFilter) (string, []any) {
	args := []any{}
	conditions := make([]string, 0, 2)

	needle := strings.TrimSpace(strings.ToLower(filter.Query))
	if needle != "" {
		conditions = append(conditions, `(lower(title) LIKE ? OR lower(original_title) LIKE ? OR lower(series_title) LIKE ? OR lower(series_original_title) LIKE ? OR lower(path) LIKE ?)`)
		like := "%" + needle + "%"
		args = append(args, like, like, like, like, like)
	}
	typeFilter := normalizeMediaType(filter.MediaType)
	if typeFilter != "" {
		conditions = append(conditions, `media_type = ?`)
		args = append(args, typeFilter)
	}
	if filter.SeriesKey != "" {
		conditions = append(conditions, "series_key = ?")
		args = append(args, filter.SeriesKey)
	}
	if dir := strings.TrimSpace(filter.Directory); dir != "" {
		// Match whole directory components. '%' and '_' in titles are literal.
		prefix := strings.TrimRight(strings.ReplaceAll(dir, "\\", "/"), "/") + "/"
		conditions = append(conditions, `starts_with(lower(replace(path, '\', '/')), lower(?))`)
		args = append(args, prefix)
	}
	if len(conditions) == 0 {
		return "", nil
	}
	return " WHERE " + strings.Join(conditions, " AND "), args
}

func (s *Store) queryVideos(baseQuery string, args []any, withSubtitles bool) ([]domain.Video, error) {
	rows, err := s.query(baseQuery, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]domain.Video, 0, 64)
	for rows.Next() {
		video, err := scanVideoRow(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, video)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	if withSubtitles {
		if err := s.attachSubtitles(out); err != nil {
			return nil, err
		}
	}
	return out, nil
}

// VideoPaths looks up only the local paths needed for playback badges.
func (s *Store) VideoPaths(ctx context.Context, ids []string) (map[string]string, error) {
	paths := make(map[string]string, len(ids))
	if len(ids) == 0 {
		return paths, nil
	}
	rows, err := s.queryContext(ctx, "SELECT id, path FROM videos WHERE id = ANY(?)", ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var id, path string
		if err := rows.Scan(&id, &path); err != nil {
			return nil, err
		}
		paths[id] = path
	}
	return paths, rows.Err()
}

// GetPosterSource only loads the fields required for path validation.
func (s *Store) GetPosterSource(videoID string) (domain.Video, bool, error) {
	var v domain.Video
	err := s.queryRow(`SELECT path, directory, file_name, media_type, poster_path FROM videos WHERE id = ?`, videoID).
		Scan(&v.Path, &v.Directory, &v.FileName, &v.MediaType, &v.PosterPath)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.Video{}, false, nil
	}
	return v, err == nil, err
}

func (s *Store) GetVideo(videoID string) (domain.Video, bool, error) {
	video, err := scanVideoRow(s.queryRow(selectVideo+" WHERE id = ?", videoID))
	if errors.Is(err, sql.ErrNoRows) {
		return domain.Video{}, false, nil
	}
	if err != nil {
		return domain.Video{}, false, err
	}
	videos := []domain.Video{video}
	if err := s.attachSubtitles(videos); err != nil {
		return domain.Video{}, false, err
	}
	return videos[0], true, nil
}

func (s *Store) UpdateVideoSubtitles(videoID string, subtitles []domain.Subtitle, updatedAt time.Time) error {
	_, err := s.ReplaceVideoSubtitles(videoID, subtitles, updatedAt, nil)
	return err
}

// ReplaceVideoSubtitles returns the committed subtitle rows with their merged source metadata.
func (s *Store) ReplaceVideoSubtitles(videoID string, subtitles []domain.Subtitle, updatedAt time.Time, explicitSourcePaths []string) (_ []domain.Subtitle, err error) {
	tx, err := s.db.Begin()
	if err != nil {
		return nil, err
	}
	defer func() {
		if err != nil {
			_ = tx.Rollback()
		}
	}()

	// The update locks the video before its subtitles and series summary change.
	var seriesKey string
	err = s.queryRowTx(tx, `UPDATE videos SET updated_at = ? WHERE id = ? RETURNING series_key`,
		updatedAt.UTC().Format(time.RFC3339Nano), videoID).Scan(&seriesKey)
	if err != nil {
		return nil, err
	}

	existingSubtitleSources, err := s.deleteSubtitleRowsTx(tx, videoID)
	if err != nil {
		return nil, err
	}
	// Overrides include explicit resets to the directory source.
	for _, path := range explicitSourcePaths {
		delete(existingSubtitleSources, subtitle.PathKey(path))
	}
	saved := make([]domain.Subtitle, 0, len(subtitles))
	for _, sub := range subtitles {
		sub = mergeSubtitleSource(sub, existingSubtitleSources)
		if err := s.insertSubtitleTx(tx, insertSubtitleSQL, videoID, sub, updatedAt); err != nil {
			return nil, err
		}
		saved = append(saved, sub)
	}
	if err = s.refreshTVSeriesTx(tx, []string{seriesKey}); err != nil {
		return nil, err
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	return saved, nil
}

func (s *Store) ListVideoDirectories(mediaType string) ([]string, error) {
	query := `SELECT DISTINCT directory FROM videos`
	var args []any
	if t := normalizeMediaType(mediaType); t != "" {
		query += ` WHERE media_type = ?`
		args = append(args, t)
	}

	rows, err := s.query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]string, 0, 32)
	for rows.Next() {
		var dir string
		if err := rows.Scan(&dir); err != nil {
			return nil, err
		}
		out = append(out, dir)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return out, nil
}

func (s *Store) countVideos() (int, error) {
	row := s.queryRow(`SELECT COUNT(1) FROM videos`)
	var count int
	if err := row.Scan(&count); err != nil {
		return 0, err
	}
	return count, nil
}

func (s *Store) countByQuery(query string, args []any) (int, error) {
	row := s.queryRow(query, args...)
	var count int
	if err := row.Scan(&count); err != nil {
		return 0, err
	}
	return count, nil
}

func (s *Store) attachSubtitles(videos []domain.Video) error {
	if len(videos) == 0 {
		return nil
	}

	ids := make([]string, len(videos))
	indexByID := make(map[string]int, len(videos))
	for i, v := range videos {
		ids[i] = v.ID
		indexByID[v.ID] = i
		videos[i].Subtitles = []domain.Subtitle{}
	}

	const query = `SELECT video_id, id, path, file_name, language, format, size, mod_time, source, source_detail
FROM subtitles WHERE video_id = ANY(?) ORDER BY file_name ASC`
	rows, err := s.query(query, ids)
	if err != nil {
		return err
	}
	defer rows.Close()

	for rows.Next() {
		var (
			videoID  string
			sub      domain.Subtitle
			modValue string
		)
		if err := rows.Scan(
			&videoID,
			&sub.ID,
			&sub.Path,
			&sub.FileName,
			&sub.Language,
			&sub.Format,
			&sub.Size,
			&modValue,
			&sub.Source,
			&sub.SourceDetail,
		); err != nil {
			return err
		}
		sub.ModTime = parseStoredTime(modValue)
		sub = normalizeSubtitleSource(sub)
		idx, ok := indexByID[videoID]
		if !ok {
			continue
		}
		videos[idx].Subtitles = append(videos[idx].Subtitles, sub)
	}
	return rows.Err()
}

const insertSubtitleSQL = `INSERT INTO subtitles(id, video_id, path, file_name, language, format, size, mod_time, updated_at, source, source_detail)
VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`

func (s *Store) insertSubtitleTx(tx *sql.Tx, query, videoID string, sub domain.Subtitle, updatedAt time.Time) error {
	_, err := s.execTx(tx, query, sub.ID, videoID, sub.Path, sub.FileName, sub.Language, sub.Format, sub.Size,
		sub.ModTime.UTC().Format(time.RFC3339Nano), updatedAt.UTC().Format(time.RFC3339Nano), sub.Source, sub.SourceDetail)
	return err
}

// Preserve the prior sources by path while replacing the subtitle rows in this transaction.
func (s *Store) deleteSubtitleRowsTx(tx *sql.Tx, videoID string) (map[string]subtitleSourceInfo, error) {
	rows, err := s.queryTx(tx, `DELETE FROM subtitles WHERE video_id = ? RETURNING path, source, source_detail`, videoID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make(map[string]subtitleSourceInfo)
	for rows.Next() {
		var (
			pathValue string
			info      subtitleSourceInfo
		)
		if err := rows.Scan(&pathValue, &info.Source, &info.SourceDetail); err != nil {
			return nil, err
		}
		out[subtitle.PathKey(pathValue)] = info
	}
	return out, rows.Err()
}

func mergeSubtitleSource(sub domain.Subtitle, existing map[string]subtitleSourceInfo) domain.Subtitle {
	source := strings.TrimSpace(sub.Source)
	detail := strings.TrimSpace(sub.SourceDetail)
	if source == "" || (normalizeSubtitleSourceValue(source) == domain.SubtitleSourceDirectory && detail == "") {
		if info, ok := existing[subtitle.PathKey(sub.Path)]; ok {
			sub.Source = info.Source
			sub.SourceDetail = info.SourceDetail
		}
	}
	return normalizeSubtitleSource(sub)
}

func normalizeSubtitleSource(sub domain.Subtitle) domain.Subtitle {
	sub.Source = normalizeSubtitleSourceValue(sub.Source)
	sub.SourceDetail = strings.TrimSpace(sub.SourceDetail)
	return sub
}

func normalizeSubtitleSourceValue(source string) string {
	switch strings.ToLower(strings.TrimSpace(source)) {
	case domain.SubtitleSourceUpload:
		return domain.SubtitleSourceUpload
	case domain.SubtitleSourceGenerated:
		return domain.SubtitleSourceGenerated
	case domain.SubtitleSourceDownload:
		return domain.SubtitleSourceDownload
	default:
		return domain.SubtitleSourceDirectory
	}
}

func normalizeMediaType(mediaType string) string {
	switch strings.ToLower(strings.TrimSpace(mediaType)) {
	case domain.MediaTypeMovie:
		return domain.MediaTypeMovie
	case domain.MediaTypeTV:
		return domain.MediaTypeTV
	default:
		return ""
	}
}

func normalizeSortBy(sortBy string) string {
	switch strings.ToLower(strings.TrimSpace(sortBy)) {
	case "year":
		return "year"
	case "releasedate", "release_date":
		return "releaseDate"
	case "title":
		return "title"
	case "updatedat", "updated_at":
		return "updatedAt"
	case "subtitlecount", "subtitle_count":
		return "subtitleCount"
	default:
		return ""
	}
}

func normalizeSortOrder(sortOrder string) string {
	switch strings.ToLower(strings.TrimSpace(sortOrder)) {
	case "asc":
		return "asc"
	default:
		return "desc"
	}
}

func sortDirection(sortOrder string) string {
	if normalizeSortOrder(sortOrder) == "asc" {
		return "ASC"
	}
	return "DESC"
}

func buildVideoOrderBy(sortBy string, sortOrder string) string {
	dir := sortDirection(sortOrder)
	switch normalizeSortBy(sortBy) {
	case "title":
		return `ORDER BY title_sort_key ` + dir + `, lower(title) ` + dir + `, path ASC`
	case "updatedAt":
		return `ORDER BY updated_at ` + dir + `, title_sort_key ASC, path ASC`
	case "subtitleCount":
		return `ORDER BY (SELECT COUNT(1) FROM subtitles s WHERE s.video_id = videos.id) ` + dir + `, title_sort_key ASC, path ASC`
	case "year":
		const emptyExpr = `CASE WHEN trim(coalesce(year, '')) = '' THEN 1 ELSE 0 END`
		const yearExpr = `CASE WHEN trim(coalesce(year, '')) ~ '^[0-9]+$' THEN CAST(year AS INTEGER) ELSE 0 END`
		return `ORDER BY ` + emptyExpr + ` ASC, ` + yearExpr + ` ` + dir + `, title_sort_key ASC, path ASC`
	case "releaseDate":
		return `ORDER BY (trim(coalesce(release_date, '')) = '') ASC, release_date ` + dir + `, title_sort_key ASC, path ASC`
	default:
		return `ORDER BY title_sort_key ASC, path ASC`
	}
}

func defaultMediaType(mediaType string) string {
	normalized := normalizeMediaType(mediaType)
	if normalized == "" {
		return domain.MediaTypeMovie
	}
	return normalized
}

func scanVideoRow(rows interface{ Scan(...any) error }) (domain.Video, error) {
	var (
		video       domain.Video
		posterPath  string
		fileModRaw  string
		fingerprint string
		updatedRaw  string
	)
	if err := rows.Scan(
		&video.ID,
		&video.Path,
		&video.Directory,
		&video.FileName,
		&video.Title,
		&video.OriginalTitle,
		&video.Year,
		&video.ReleaseDate,
		&video.ImdbID,
		&video.TmdbID,
		&video.MediaType,
		&video.MetadataSource,
		&video.SeriesTitle,
		&video.SeriesOriginalTitle,
		&video.SeriesImdbID,
		&video.SeriesTmdbID,
		&posterPath,
		&video.FileSize,
		&fileModRaw,
		&fingerprint,
		&updatedRaw,
		&video.SeriesKey,
		&video.SeriesPath,
		&video.SeriesTitleSortKey,
		&video.Season, &video.Episode,
	); err != nil {
		return domain.Video{}, err
	}
	video.PosterPath = posterPath
	video.ScanFingerprint = fingerprint
	if strings.TrimSpace(fileModRaw) != "" {
		video.FileModTime = parseStoredTime(fileModRaw)
	}
	video.UpdatedAt = parseStoredTime(updatedRaw)
	return video, nil
}

func parseStoredTime(raw string) time.Time {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return time.Time{}
	}
	for _, layout := range []string{
		time.RFC3339Nano,
		time.RFC3339,
		"2006-01-02 15:04:05.999999999Z07:00",
		"2006-01-02 15:04:05Z07:00",
		"2006-01-02 15:04:05.999999999",
		"2006-01-02 15:04:05",
	} {
		if t, err := time.Parse(layout, raw); err == nil {
			return t.UTC()
		}
	}
	return time.Time{}
}
