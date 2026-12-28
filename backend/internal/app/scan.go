package app

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/scanner"
	"subtitle-ui/backend/internal/subtitle"
)

func (s *Service) RunScan(ctx context.Context) domain.ScanStatus {
	return s.RunFileScan(ctx, nil, nil)
}

func (s *Service) RunFileScan(ctx context.Context, movieDirs []string, tvDirs []string) domain.ScanStatus {
	if !s.scanRunMu.TryLock() {
		status := s.ScanStatus()
		if strings.TrimSpace(status.Error) == "" {
			status.Error = "scan already running"
		}
		return status
	}
	defer s.scanRunMu.Unlock()

	started := time.Now().UTC()
	s.scan.mu.Lock()
	s.scan.running = true
	s.scan.startedAt = &started
	s.scan.mu.Unlock()

	defer func() {
		s.scan.mu.Lock()
		s.scan.running = false
		s.scan.mu.Unlock()
	}()

	fullLibrary := len(movieDirs) == 0 && len(tvDirs) == 0
	var movieTargets, tvTargets []string
	var movieResolveErr, tvResolveErr error
	if fullLibrary || len(movieDirs) > 0 {
		movieTargets, movieResolveErr = s.resolveDirectoriesForType(domain.MediaTypeMovie, movieDirs)
	}
	if fullLibrary || len(tvDirs) > 0 {
		tvTargets, tvResolveErr = s.resolveDirectoriesForType(domain.MediaTypeTV, tvDirs)
	}
	replaceScopes := mergeScanScopes(movieTargets, tvTargets)
	if fullLibrary {
		// Empty scopes means full-library replace in the store.
		replaceScopes = nil
	}

	var beforeVideos []domain.Video
	if fullLibrary || len(replaceScopes) > 0 {
		var err error
		beforeVideos, err = s.store.ListScanVideosMeta(replaceScopes)
		if err != nil {
			return domain.ScanStatus{Error: err.Error()}
		}
	}
	previousByPath := make(map[string]domain.Video, len(beforeVideos))
	for _, video := range beforeVideos {
		previousByPath[video.Path] = video
	}

	type scanResult struct {
		found   []domain.Video
		rebuilt []domain.Video
		skipped int
		err     error
	}
	done := make(chan scanResult, 1)
	go func() {
		found := make([]domain.Video, 0, 256)
		rebuilt := make([]domain.Video, 0, 64)
		skipped := 0
		moviePosterCache := make(map[string]string)
		tvPosterCache := make(map[string]string)
		dirIndex := scanner.NewDirIndex()
		resolveFingerprint := func(videoPath string, mediaType string) (string, int64, time.Time, error) {
			poster := s.discoverPosterPathForScan(videoPath, mediaType, moviePosterCache, tvPosterCache)
			return dirIndex.ComputeMediaFingerprint(videoPath, mediaType, poster)
		}

		var scanErr error
		for _, target := range []struct {
			mediaType string
			dirs      []string
		}{{domain.MediaTypeMovie, movieTargets}, {domain.MediaTypeTV, tvTargets}} {
			if len(target.dirs) == 0 {
				continue
			}
			scanned, err := s.scanner.ScanDirectoriesIncrementalCtx(
				ctx, target.dirs, target.mediaType, previousByPath, resolveFingerprint, dirIndex,
			)
			scanErr = errors.Join(scanErr, prefixedError(target.mediaType+" scan", err))
			found = append(found, scanned.Found...)
			skipped += scanned.Stats.Skipped
			for _, video := range scanned.Found {
				if _, ok := scanned.Rebuilt[video.Path]; ok {
					rebuilt = append(rebuilt, video)
				}
			}
		}

		rebuilt = s.assignPosterPaths(rebuilt, moviePosterCache, tvPosterCache)
		for i := range rebuilt {
			fp, size, modTime, fpErr := dirIndex.ComputeMediaFingerprint(rebuilt[i].Path, rebuilt[i].MediaType, rebuilt[i].PosterPath)
			if fpErr == nil {
				rebuilt[i].ScanFingerprint = fp
				rebuilt[i].FileSize = size
				rebuilt[i].FileModTime = modTime
				continue
			}
			if prev, ok := previousByPath[rebuilt[i].Path]; ok {
				rebuilt[i].ScanFingerprint = prev.ScanFingerprint
			}
		}

		// Merge rebuilt (with poster/fingerprint) back into found for path completeness.
		rebuiltByPath := make(map[string]domain.Video, len(rebuilt))
		for _, video := range rebuilt {
			rebuiltByPath[video.Path] = video
		}
		for i, video := range found {
			if updated, ok := rebuiltByPath[video.Path]; ok {
				found[i] = updated
			}
		}

		done <- scanResult{
			found:   found,
			rebuilt: rebuilt,
			skipped: skipped,
			err: errors.Join(
				prefixedError("movie directory resolve", movieResolveErr),
				prefixedError("tv directory resolve", tvResolveErr),
				scanErr,
			),
		}
	}()

	result := <-done

	finished := time.Now().UTC()

	if ctxErr := ctx.Err(); ctxErr != nil && !errors.Is(result.err, ctxErr) {
		result.err = errors.Join(result.err, ctxErr)
	}
	wipeGuardTripped := false
	// Only refuse empty full-library scans. Partial scans may legitimately find
	// zero videos under the selected directories without wiping the rest of the DB.
	if result.err == nil && fullLibrary && len(result.found) == 0 && len(beforeVideos) > 0 {
		wipeGuardTripped = true
		result.err = fmt.Errorf(
			"scan returned no videos but previous scan had %d; refusing to overwrite database (check media root access)",
			len(beforeVideos),
		)
	}

	persisted := false
	if result.err == nil {
		for i := range result.rebuilt {
			annotateVideoSeriesFields(&result.rebuilt[i], s.cfg.TVMediaRoot)
		}
		if err := s.store.SaveScanReconcileCtx(ctx, result.found, result.rebuilt, started, finished, "", replaceScopes); err != nil {
			result.err = prefixedError("persist scan result", err)
		} else {
			persisted = true
			if err := s.syncSkippedTVSeriesKeys(result.found, result.rebuilt, previousByPath); err != nil {
				result.err = prefixedError("series keys", err)
			}
		}
	}

	canceled := errors.Is(result.err, context.Canceled) || errors.Is(result.err, context.DeadlineExceeded)
	if result.err != nil && !persisted {
		// A failed run records the previous library count without reconciling rows.
		saveCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
		err := s.store.SaveScanReconcileCtx(saveCtx, beforeVideos, nil, started, finished, result.err.Error(), nil)
		cancel()
		if err != nil {
			result.err = errors.Join(result.err, prefixedError("persist failed scan run", err))
		}
	}

	// The committed result already contains every fingerprint in scope.
	// No second library read is needed to produce the audit diff.
	changes := videoChanges{}
	if persisted {
		changes = calculateVideoChanges(beforeVideos, result.found)
	}
	status, statusErr := s.store.GetLatestScanStatus()
	if statusErr != nil {
		result.err = errors.Join(result.err, prefixedError("load scan status", statusErr))
	}
	scanMessage := fmt.Sprintf(
		"videos=%d added=%d removed=%d updated=%d skipped=%d",
		status.VideoCount,
		changes.Added,
		changes.Removed,
		changes.Updated,
		result.skipped,
	)
	if canceled {
		scanMessage += "; scan canceled"
	}
	if wipeGuardTripped {
		scanMessage += "; wipe guard tripped"
	}
	if result.err != nil {
		scanMessage += fmt.Sprintf("; error=%s", result.err.Error())
	}
	scanStatus := "ok"
	if result.err != nil {
		scanStatus = "error"
	}
	// Hourly scans are quiet when the library is unchanged. Failures, cancels,
	// and the wipe guard still leave an audit row. scan_runs is recorded either way.
	libraryUnchanged := changes.Added == 0 && changes.Removed == 0 && changes.Updated == 0
	if result.err != nil || !libraryUnchanged {
		s.recordOpCtx(ctx, "scan", systemOperationVideoID, "", "", scanStatus, scanMessage)
	}

	if result.err != nil {
		status.Error = result.err.Error()
	}
	return status
}

func (s *Service) discoverPosterPathForScan(videoPath string, mediaType string, movieCache map[string]string, tvCache map[string]string) string {
	absPath, err := filepath.Abs(videoPath)
	if err != nil {
		return ""
	}
	stub := domain.Video{
		Path:      absPath,
		Directory: filepath.Dir(absPath),
		FileName:  filepath.Base(absPath),
		MediaType: mediaType,
	}
	if movieCache == nil {
		movieCache = make(map[string]string)
	}
	if tvCache == nil {
		tvCache = make(map[string]string)
	}
	switch normalizePosterMediaType(mediaType) {
	case domain.MediaTypeTV:
		return s.findTVPosterPath(stub, tvCache)
	default:
		return s.findMoviePosterPath(stub, movieCache)
	}
}

func (s *Service) DiscoverDirectories(ctx context.Context) domain.DirectoryScanResult {
	movieRoot := filepath.Clean(s.cfg.MovieMediaRoot)
	tvRoot := filepath.Clean(s.cfg.TVMediaRoot)
	result := domain.DirectoryScanResult{
		GeneratedAt:   time.Now().UTC(),
		MovieRoot:     movieRoot,
		TVRoot:        tvRoot,
		MovieCount:    0,
		TVSeriesCount: 0,
		Movie:         []domain.ScanDirectory{},
		TV:            []domain.ScanDirectory{},
	}

	type discoverResult struct {
		dirs []domain.ScanDirectory
		err  error
	}

	movieCh := make(chan discoverResult, 1)
	tvCh := make(chan discoverResult, 1)

	go func() {
		dirs, err := s.scanner.DiscoverDirectoriesCtx(ctx, movieRoot, domain.MediaTypeMovie)
		movieCh <- discoverResult{dirs: dirs, err: err}
	}()
	go func() {
		if strings.EqualFold(movieRoot, tvRoot) {
			tvCh <- discoverResult{dirs: []domain.ScanDirectory{}, err: nil}
			return
		}
		dirs, err := s.scanner.DiscoverDirectoriesCtx(ctx, tvRoot, domain.MediaTypeTV)
		tvCh <- discoverResult{dirs: dirs, err: err}
	}()

	var movieRes discoverResult
	var tvRes discoverResult
	select {
	case <-ctx.Done():
		result.Errors = []string{ctx.Err().Error()}
		s.setLastDirectoryScan(result)
		return result
	case movieRes = <-movieCh:
	}
	select {
	case <-ctx.Done():
		result.Errors = append(result.Errors, ctx.Err().Error())
		s.setLastDirectoryScan(result)
		return result
	case tvRes = <-tvCh:
	}

	result.Movie = movieRes.dirs
	result.TV = tvRes.dirs
	if movieRes.err != nil {
		result.Errors = append(result.Errors, "movie: "+movieRes.err.Error())
	}
	if tvRes.err != nil {
		result.Errors = append(result.Errors, "tv: "+tvRes.err.Error())
	}

	s.populateDirectoryScanCounts(&result)
	s.setLastDirectoryScan(result)
	return result
}

func (s *Service) LastDirectoryScan() domain.DirectoryScanResult {
	s.dirScanMu.RLock()
	result := cloneDirectoryScanResult(s.lastDirScan)
	s.dirScanMu.RUnlock()
	s.populateDirectoryScanCounts(&result)
	return result
}

func (s *Service) ScanStatus() domain.ScanStatus {
	status, err := s.store.GetLatestScanStatus()
	if err != nil {
		status.Error = err.Error()
	}

	s.scan.mu.RLock()
	defer s.scan.mu.RUnlock()
	status.Running = s.scan.running
	if s.scan.running && s.scan.startedAt != nil {
		started := *s.scan.startedAt
		status.LastStartedAt = &started
	}
	return status
}

func (s *Service) resolveDirectoriesForType(mediaType string, requested []string) ([]string, error) {
	root := filepath.Clean(s.rootByMediaType(mediaType))
	if root == "" {
		return nil, fmt.Errorf("unknown media type: %s", mediaType)
	}

	if len(requested) == 0 {
		if mediaType == domain.MediaTypeTV && strings.EqualFold(filepath.Clean(s.cfg.MovieMediaRoot), filepath.Clean(s.cfg.TVMediaRoot)) {
			return []string{}, nil
		}
		return []string{root}, nil
	}

	seen := make(map[string]struct{}, len(requested))
	out := make([]string, 0, len(requested))
	warnings := make([]string, 0, 4)
	for _, raw := range requested {
		if strings.TrimSpace(raw) == "" {
			continue
		}

		abs, err := filepath.Abs(raw)
		if err != nil {
			warnings = append(warnings, fmt.Sprintf("%s: %v", raw, err))
			continue
		}
		abs = filepath.Clean(abs)
		if !subtitle.EnsureWithinRoot(root, abs) {
			warnings = append(warnings, fmt.Sprintf("%s (outside %s root)", raw, mediaType))
			continue
		}

		info, err := os.Stat(abs)
		if err != nil {
			warnings = append(warnings, fmt.Sprintf("%s: %v", abs, err))
			continue
		}
		if !info.IsDir() {
			warnings = append(warnings, fmt.Sprintf("%s is not a directory", abs))
			continue
		}

		key := strings.ToLower(abs)
		if _, ok := seen[key]; ok {
			continue
		}
		seen[key] = struct{}{}
		out = append(out, abs)
	}

	if len(out) == 0 {
		if len(warnings) > 0 {
			return nil, fmt.Errorf("no valid %s directories (%s)", mediaType, strings.Join(warnings, "; "))
		}
		return nil, fmt.Errorf("no valid %s directories", mediaType)
	}
	// Partial invalid paths are skipped; do not return an error so a successful
	// scan of the remaining directories can still reconcile (hard failures still error).
	return out, nil
}

func (s *Service) rootByMediaType(mediaType string) string {
	if strings.EqualFold(mediaType, domain.MediaTypeTV) {
		return s.cfg.TVMediaRoot
	}
	return s.cfg.MovieMediaRoot
}

func (s *Service) setLastDirectoryScan(result domain.DirectoryScanResult) {
	s.dirScanMu.Lock()
	defer s.dirScanMu.Unlock()
	s.lastDirScan = cloneDirectoryScanResult(result)
}

func (s *Service) populateDirectoryScanCounts(result *domain.DirectoryScanResult) {
	if result == nil {
		return
	}

	page, err := s.ListVideosPage("", domain.MediaTypeMovie, "", 1, 1, "", "")
	if err != nil {
		result.Errors = append(result.Errors, "movie count: "+err.Error())
	} else {
		result.MovieCount = page.Total
	}
	tvCount, err := s.countTVSeries()
	if err != nil {
		result.Errors = append(result.Errors, "tv series count: "+err.Error())
	} else {
		result.TVSeriesCount = tvCount
	}
}

func (s *Service) countTVSeries() (int, error) {
	dirs, err := s.store.ListVideoDirectories(domain.MediaTypeTV)
	if err != nil {
		return 0, err
	}
	tvRoot := strings.TrimSpace(s.cfg.TVMediaRoot)
	seen := make(map[string]struct{}, len(dirs))
	for _, dir := range dirs {
		key := computeTVSeriesKeyFromDir(dir, tvRoot)
		if key == "" {
			continue
		}
		seen[key] = struct{}{}
	}
	return len(seen), nil
}
