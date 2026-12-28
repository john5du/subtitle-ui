package store

import (
	"context"
	"database/sql"
	"errors"
	"path/filepath"
	"strings"
	"time"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/textsort"
)

// SaveScanReconcileCtx reconciles the library with a scan. Empty replaceScopes
// covers the full library. Otherwise only missing videos under the selected
// directories are deleted.
//   - found defines the complete set of video paths still present on disk (in scope)
//   - rebuilt are upserted (metadata/subtitles rewritten); skipped found videos are left untouched
//   - videos in scope that are not in found are deleted
//
// When scanErr is non-empty, only the scan_runs row is written — no deletes or upserts.
// Partial scan failures must not wipe half the library (e.g. TV root down while movies scan OK).
func (s *Store) SaveScanReconcileCtx(ctx context.Context, found []domain.Video, rebuilt []domain.Video, startedAt time.Time, finishedAt time.Time, scanErr string, replaceScopes []string) (err error) {
	if ctx == nil {
		ctx = context.Background()
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() {
		if err != nil {
			_ = tx.Rollback()
		}
	}()

	recordRun := func() error {
		// A partial result contains only the scanned directories. The status
		// must still report the size of the entire committed library.
		count := len(found)
		if len(replaceScopes) > 0 || scanErr != "" {
			if err := s.queryRowTx(tx, "SELECT COUNT(*) FROM videos").Scan(&count); err != nil {
				return err
			}
		}
		_, err := s.execTx(tx,
			`INSERT INTO scan_runs(started_at, finished_at, video_count, error) VALUES(?, ?, ?, ?)`,
			startedAt.UTC().Format(time.RFC3339Nano), finishedAt.UTC().Format(time.RFC3339Nano), count, scanErr)
		if err != nil {
			return err
		}
		return tx.Commit()
	}

	// Never reconcile an incomplete result from a failed scan.
	if strings.TrimSpace(scanErr) != "" {
		return recordRun()
	}

	foundPaths := make(map[string]struct{}, len(found))
	for _, video := range found {
		foundPaths[normalizeScanPath(video.Path)] = struct{}{}
	}

	deletedKeys, err := s.deleteMissingVideosForScanScopesTx(tx, replaceScopes, foundPaths)
	if err != nil {
		return err
	}
	affectedSeries := append([]string{}, deletedKeys...)

	for _, video := range rebuilt {
		var lastUpdate, oldKey string
		var dbUpdatedAt time.Time
		row := s.queryRowTx(tx, `SELECT updated_at, series_key FROM videos WHERE id = ? FOR UPDATE`, video.ID)
		lockErr := row.Scan(&lastUpdate, &oldKey)
		if lockErr != nil && !errors.Is(lockErr, sql.ErrNoRows) {
			return lockErr
		}
		if lockErr == nil {
			dbUpdatedAt = parseStoredTime(lastUpdate)
			affectedSeries = append(affectedSeries, oldKey)
		}
		affectedSeries = append(affectedSeries, video.SeriesKey)
		// A subtitle write that finished after this scan started must not be
		// clobbered by a stale on-disk snapshot collected earlier in the walk.
		skipSubtitles := lockErr == nil && dbUpdatedAt.After(startedAt)

		fileModTime := ""
		if !video.FileModTime.IsZero() {
			fileModTime = video.FileModTime.UTC().Format(time.RFC3339Nano)
		}

		videoUpdatedAt := video.UpdatedAt
		if skipSubtitles && dbUpdatedAt.After(videoUpdatedAt) {
			videoUpdatedAt = dbUpdatedAt
		}

		_, err = s.execTx(
			tx,
			upsertVideoSQL,
			video.ID,
			video.Path,
			video.Directory,
			video.FileName,
			video.Title,
			video.OriginalTitle,
			video.Year,
			strings.TrimSpace(video.ReleaseDate),
			video.ImdbID,
			video.TmdbID,
			defaultMediaType(video.MediaType),
			video.MetadataSource,
			video.SeriesTitle,
			video.SeriesOriginalTitle,
			video.SeriesImdbID,
			video.SeriesTmdbID,
			video.PosterPath,
			video.FileSize,
			fileModTime,
			video.ScanFingerprint,
			videoUpdatedAt.UTC().Format(time.RFC3339Nano),
			textsort.SortKey(video.Title),
			strings.TrimSpace(video.SeriesKey),
			strings.TrimSpace(video.SeriesPath),
			strings.TrimSpace(video.SeriesTitleSortKey),
			video.Season, video.Episode,
		)
		if err != nil {
			return err
		}

		if skipSubtitles {
			continue
		}

		existingSubtitleSources, err := s.deleteSubtitleRowsTx(tx, video.ID)
		if err != nil {
			return err
		}
		for _, sub := range video.Subtitles {
			sub = mergeSubtitleSource(sub, existingSubtitleSources)
			if err := s.insertSubtitleTx(tx, upsertSubtitleSQL, video.ID, sub, videoUpdatedAt); err != nil {
				return err
			}
		}
	}

	if err = s.refreshTVSeriesTx(tx, affectedSeries); err != nil {
		return err
	}

	return recordRun()
}

const upsertVideoSQL = `INSERT INTO videos(id, path, directory, file_name, title, original_title, year, release_date, imdb_id, tmdb_id, media_type, metadata_source, series_title, series_original_title, series_imdb_id, series_tmdb_id, poster_path, file_size, file_mod_time, scan_fingerprint, updated_at, title_sort_key, series_key, series_path, series_title_sort_key, season, episode)
VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  path = excluded.path,
  directory = excluded.directory,
  file_name = excluded.file_name,
  title = excluded.title,
  original_title = excluded.original_title,
  year = excluded.year,
  release_date = excluded.release_date,
  imdb_id = excluded.imdb_id,
  tmdb_id = excluded.tmdb_id,
  media_type = excluded.media_type,
  metadata_source = excluded.metadata_source,
  series_title = excluded.series_title,
  series_original_title = excluded.series_original_title,
  series_imdb_id = excluded.series_imdb_id,
  series_tmdb_id = excluded.series_tmdb_id,
  poster_path = excluded.poster_path,
  file_size = excluded.file_size,
  file_mod_time = excluded.file_mod_time,
  scan_fingerprint = excluded.scan_fingerprint,
  updated_at = excluded.updated_at,
  title_sort_key = excluded.title_sort_key,
  series_key = excluded.series_key,
  series_path = excluded.series_path,
  series_title_sort_key = excluded.series_title_sort_key,
  season = excluded.season,
  episode = excluded.episode`

// Scans accept duplicate IDs in the input. Manual replacements use a strict INSERT.
const upsertSubtitleSQL = insertSubtitleSQL + `
ON CONFLICT(id) DO UPDATE SET
  video_id = excluded.video_id,
  path = excluded.path,
  file_name = excluded.file_name,
  language = excluded.language,
  format = excluded.format,
  size = excluded.size,
  mod_time = excluded.mod_time,
  updated_at = excluded.updated_at,
  source = excluded.source,
  source_detail = excluded.source_detail`

func (s *Store) deleteMissingVideosForScanScopesTx(tx *sql.Tx, replaceScopes []string, foundPaths map[string]struct{}) ([]string, error) {
	clause, args := scanScopeFilter(replaceScopes)
	rows, err := s.queryTx(tx, `SELECT id, path, series_key FROM videos`+clause, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	ids := make([]string, 0, 64)
	seriesKeys := make([]string, 0, 16)
	for rows.Next() {
		var id, path, seriesKey string
		if err := rows.Scan(&id, &path, &seriesKey); err != nil {
			return nil, err
		}
		if _, ok := foundPaths[normalizeScanPath(path)]; ok {
			continue
		}
		ids = append(ids, id)
		seriesKeys = append(seriesKeys, seriesKey)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	for _, id := range ids {
		if _, err := s.execTx(tx, `DELETE FROM videos WHERE id = ?`, id); err != nil {
			return nil, err
		}
	}
	return seriesKeys, nil
}

// ListScanVideosMeta reads only the previous rows that this scan can reconcile.
func (s *Store) ListScanVideosMeta(scopes []string) ([]domain.Video, error) {
	clause, args := scanScopeFilter(scopes)
	return s.queryVideos(selectVideo+clause, args, false)
}

func scanScopeFilter(scopes []string) (string, []any) {
	if len(scopes) == 0 {
		return "", nil
	}
	terms := make([]string, 0, len(scopes))
	args := make([]any, 0, len(scopes))
	for _, scope := range scopes {
		prefix := normalizeScanPath(scope)
		if prefix == "" || prefix == "." {
			continue
		}
		terms = append(terms, `starts_with(replace(path, '\', '/'), ?)`)
		args = append(args, prefix+"/")
	}
	if len(terms) == 0 {
		return " WHERE FALSE", nil
	}
	return " WHERE " + strings.Join(terms, " OR "), args
}

func normalizeScanPath(path string) string {
	cleaned := filepath.Clean(strings.TrimSpace(path))
	cleaned = strings.ReplaceAll(cleaned, "\\", "/")
	return strings.TrimRight(cleaned, "/")
}

func (s *Store) GetLatestScanStatus() (domain.ScanStatus, error) {
	status := domain.ScanStatus{}
	row := s.queryRow(
		`SELECT started_at, finished_at, video_count, error
FROM scan_runs ORDER BY id DESC LIMIT 1`,
	)

	var (
		startedRaw  string
		finishedRaw string
		videoCount  int
		scanErr     string
	)
	err := row.Scan(&startedRaw, &finishedRaw, &videoCount, &scanErr)
	if errors.Is(err, sql.ErrNoRows) {
		count, countErr := s.countVideos()
		if countErr != nil {
			return status, countErr
		}
		status.VideoCount = count
		return status, nil
	}
	if err != nil {
		return status, err
	}

	started := parseStoredTime(startedRaw)
	finished := parseStoredTime(finishedRaw)
	status.LastStartedAt = &started
	status.LastFinishedAt = &finished
	status.VideoCount = videoCount
	status.Error = scanErr
	return status, nil
}
