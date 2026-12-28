package scanner

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/episode"
	"subtitle-ui/backend/internal/idhash"
	"subtitle-ui/backend/internal/subtitle"
)

var videoExtensions = map[string]struct{}{
	".mp4":  {},
	".mkv":  {},
	".avi":  {},
	".mov":  {},
	".wmv":  {},
	".flv":  {},
	".m4v":  {},
	".mpeg": {},
	".mpg":  {},
}

var subtitleExtensions = map[string]struct{}{
	".srt": {},
	".ass": {},
	".ssa": {},
	".vtt": {},
	".sub": {},
}

var errMetadataNotFound = errors.New("metadata nfo not found")

type Scanner struct {
	// readDir lists a directory. Tests replace it to count listings. Production uses os.ReadDir.
	readDir func(string) ([]os.DirEntry, error)
}

type ScanStats struct {
	Found   int
	Rebuilt int
	Skipped int
}

type IncrementalScanResult struct {
	Found   []domain.Video
	Rebuilt map[string]struct{}
	Stats   ScanStats
}

func New() *Scanner {
	return &Scanner{readDir: os.ReadDir}
}

func (s *Scanner) newDirIndex() *DirIndex {
	if s == nil || s.readDir == nil {
		return NewDirIndex()
	}
	return newDirIndex(s.readDir)
}

// ScanDirectoriesIncrementalCtx walks roots and reuses previous rows when
// resolveFingerprint matches the stored ScanFingerprint. previous is keyed by
// absolute path. resolveFingerprint must return the same fingerprint that will
// be stored after a rebuild (including poster component). index caches directory
// listings for this walk; nil builds one from the scanner. Pass the same index
// the fingerprint callback uses so each directory is listed once.
func (s *Scanner) ScanDirectoriesIncrementalCtx(
	ctx context.Context,
	roots []string,
	mediaType string,
	previous map[string]domain.Video,
	resolveFingerprint func(videoPath string, mediaType string) (string, int64, time.Time, error),
	index *DirIndex,
) (IncrementalScanResult, error) {
	if index == nil {
		index = s.newDirIndex()
	}
	uniqueRoots := uniqueAbsDirectories(roots)
	out := IncrementalScanResult{
		Found:   make([]domain.Video, 0, 128),
		Rebuilt: make(map[string]struct{}, 64),
	}
	if len(uniqueRoots) == 0 {
		return out, nil
	}

	seenVideoPath := make(map[string]struct{}, 256)
	var scanErrs []error

	for _, rootAbs := range uniqueRoots {
		if err := ctx.Err(); err != nil {
			scanErrs = append(scanErrs, err)
			break
		}
		info, err := os.Stat(rootAbs)
		if err != nil {
			scanErrs = append(scanErrs, fmt.Errorf("stat root %s: %w", rootAbs, err))
			continue
		}
		if !info.IsDir() {
			scanErrs = append(scanErrs, fmt.Errorf("scan root is not a directory: %s", rootAbs))
			continue
		}

		var skippedDirs []string
		walkErr := filepath.WalkDir(rootAbs, func(path string, d fs.DirEntry, walkErr error) error {
			if err := ctx.Err(); err != nil {
				return err
			}
			if err := skipWalkError(rootAbs, path, d, walkErr, &skippedDirs); err != nil {
				return err
			}
			if walkErr != nil {
				return nil
			}
			if d == nil || d.IsDir() {
				return nil
			}

			if !isVideoExt(filepath.Ext(d.Name())) {
				return nil
			}

			videoPath, err := filepath.Abs(path)
			if err != nil {
				return fmt.Errorf("abs path %s: %w", path, err)
			}
			if _, ok := seenVideoPath[videoPath]; ok {
				return nil
			}
			seenVideoPath[videoPath] = struct{}{}

			dir := filepath.Dir(videoPath)
			base := strings.TrimSuffix(filepath.Base(videoPath), filepath.Ext(videoPath))
			if !index.hasMetadataSidecar(dir, base, mediaType) {
				return nil
			}

			if previous != nil && resolveFingerprint != nil {
				if prev, ok := previous[videoPath]; ok {
					fp := strings.TrimSpace(prev.ScanFingerprint)
					if fp != "" {
						diskFP, size, modTime, fpErr := resolveFingerprint(videoPath, mediaType)
						if fpErr == nil && diskFP == fp {
							reused := prev
							reused.FileSize = size
							reused.FileModTime = modTime
							out.Found = append(out.Found, reused)
							out.Stats.Found++
							out.Stats.Skipped++
							return nil
						}
					}
				}
			}

			video, buildErr := s.buildVideo(videoPath, mediaType, index)
			if buildErr != nil {
				if errors.Is(buildErr, errMetadataNotFound) {
					return nil
				}
				return fmt.Errorf("build video %s: %w", videoPath, buildErr)
			}
			out.Found = append(out.Found, video)
			out.Rebuilt[video.Path] = struct{}{}
			out.Stats.Found++
			out.Stats.Rebuilt++
			return nil
		})
		if walkErr != nil {
			scanErrs = append(scanErrs, fmt.Errorf("walk %s: %w", rootAbs, walkErr))
		}
		retainPreviousUnderSkipped(previous, skippedDirs, seenVideoPath, &out)
	}

	sort.Slice(out.Found, func(i int, j int) bool {
		if out.Found[i].Title == out.Found[j].Title {
			return out.Found[i].Path < out.Found[j].Path
		}
		return out.Found[i].Title < out.Found[j].Title
	})

	if len(scanErrs) > 0 {
		return out, errors.Join(scanErrs...)
	}
	return out, nil
}

func (s *Scanner) DiscoverDirectoriesCtx(ctx context.Context, root string, mediaType string) ([]domain.ScanDirectory, error) {
	rootAbs, err := filepath.Abs(root)
	if err != nil {
		return nil, err
	}

	info, err := os.Stat(rootAbs)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() {
		return nil, fmt.Errorf("scan root is not a directory: %s", rootAbs)
	}

	type counter struct {
		videoCount    int
		metadataCount int
	}
	byDir := make(map[string]*counter, 256)

	walkErr := filepath.WalkDir(rootAbs, func(path string, d fs.DirEntry, walkErr error) error {
		if err := ctx.Err(); err != nil {
			return err
		}
		if err := skipWalkError(rootAbs, path, d, walkErr, nil); err != nil {
			return err
		}
		if walkErr != nil {
			return nil
		}
		if d == nil || d.IsDir() {
			return nil
		}

		ext := strings.ToLower(filepath.Ext(d.Name()))
		if !isVideoExt(ext) && !isMetadataExt(ext) {
			return nil
		}

		dir := filepath.Dir(path)
		item := byDir[dir]
		if item == nil {
			item = &counter{}
			byDir[dir] = item
		}
		if isVideoExt(ext) {
			item.videoCount++
		} else if isMetadataExt(ext) {
			item.metadataCount++
		}
		return nil
	})
	if walkErr != nil {
		return nil, walkErr
	}

	out := make([]domain.ScanDirectory, 0, len(byDir))
	for dir, c := range byDir {
		if c.videoCount == 0 && c.metadataCount == 0 {
			continue
		}
		out = append(out, domain.ScanDirectory{
			ID:                makeID(mediaType + ":" + dir),
			Path:              dir,
			MediaType:         mediaType,
			VideoFileCount:    c.videoCount,
			MetadataFileCount: c.metadataCount,
			HasVideo:          c.videoCount > 0,
			HasMetadata:       c.metadataCount > 0,
		})
	}

	sort.Slice(out, func(i int, j int) bool {
		return out[i].Path < out[j].Path
	})

	return out, nil
}

func (s *Scanner) ScanSubtitlesForVideo(videoPath string) ([]domain.Subtitle, error) {
	videoAbs, err := filepath.Abs(videoPath)
	if err != nil {
		return nil, err
	}
	return s.scanSubtitles(videoAbs, s.newDirIndex())
}

func (s *Scanner) scanSubtitles(videoAbs string, index *DirIndex) ([]domain.Subtitle, error) {
	if index == nil {
		index = s.newDirIndex()
	}
	dir := filepath.Dir(videoAbs)
	videoBase := strings.TrimSuffix(filepath.Base(videoAbs), filepath.Ext(videoAbs))
	files, err := index.subtitleFiles(videoAbs)
	if err != nil {
		return nil, err
	}

	out := make([]domain.Subtitle, 0, len(files))
	for _, file := range files {
		ext := strings.ToLower(filepath.Ext(file.name))
		subPath := filepath.Join(dir, file.name)
		out = append(out, domain.Subtitle{
			ID:       makeID(videoAbs + "::" + subPath),
			Path:     subPath,
			FileName: file.name,
			Language: subtitle.InferSidecarLanguageLabel(videoBase, file.name),
			Format:   strings.TrimPrefix(ext, "."),
			Size:     file.info.Size(),
			ModTime:  file.info.ModTime(),
			Source:   domain.SubtitleSourceDirectory,
		})
	}

	sort.Slice(out, func(i int, j int) bool {
		return out[i].FileName < out[j].FileName
	})
	return out, nil
}

func (s *Scanner) buildVideo(path string, mediaType string, index *DirIndex) (domain.Video, error) {
	absPath, err := filepath.Abs(path)
	if err != nil {
		return domain.Video{}, err
	}

	dir := filepath.Dir(absPath)
	fileName := filepath.Base(absPath)
	base := strings.TrimSuffix(fileName, filepath.Ext(fileName))

	videoMetadata, source := readVideoMetadata(dir, base, mediaType == domain.MediaTypeTV)
	seriesMetadata := nfoMetadata{}
	seriesSource := ""
	if mediaType == domain.MediaTypeTV {
		seriesMetadata, seriesSource = readTVSeriesMetadata(dir)
	}
	if source == "" && seriesSource != "" {
		source = seriesSource
	}
	if source == "" {
		return domain.Video{}, errMetadataNotFound
	}
	title := videoMetadata.Title
	if title == "" && mediaType == domain.MediaTypeTV {
		title = seriesMetadata.Title
	}
	if title == "" {
		title = base
	}
	year := videoMetadata.Year
	if year == "" && mediaType == domain.MediaTypeTV {
		year = seriesMetadata.Year
	}
	var season, number *int
	releaseDate := firstNFODate(videoMetadata.Premiered, videoMetadata.ReleaseDate, videoMetadata.Aired)
	if mediaType == domain.MediaTypeTV {
		if match := episode.Resolve(fileName, dir, videoMetadata.Title, videoMetadata.Season, videoMetadata.Episode); match != nil {
			season, number = &match.Season, &match.Episode
		}
		releaseDate = firstNFODate(videoMetadata.Aired, videoMetadata.Premiered, videoMetadata.ReleaseDate)
	}

	subtitles, err := s.scanSubtitles(absPath, index)
	if err != nil {
		return domain.Video{}, fmt.Errorf("scan subtitles for %s: %w", absPath, err)
	}

	var fileSize int64
	var fileModTime time.Time
	if info, statErr := os.Stat(absPath); statErr == nil {
		fileSize = info.Size()
		fileModTime = info.ModTime().UTC()
	}

	return domain.Video{
		ID:                  makeID(absPath),
		Path:                absPath,
		Directory:           dir,
		FileName:            fileName,
		Title:               title,
		OriginalTitle:       videoMetadata.OriginalTitle,
		Year:                year,
		ReleaseDate:         releaseDate,
		ImdbID:              videoMetadata.ImdbID,
		TmdbID:              videoMetadata.TmdbID,
		MediaType:           mediaType,
		MetadataSource:      source,
		Season:              season,
		Episode:             number,
		SeriesTitle:         seriesMetadata.Title,
		SeriesOriginalTitle: seriesMetadata.OriginalTitle,
		SeriesImdbID:        seriesMetadata.ImdbID,
		SeriesTmdbID:        seriesMetadata.TmdbID,
		FileSize:            fileSize,
		FileModTime:         fileModTime,
		Subtitles:           subtitles,
		UpdatedAt:           time.Now().UTC(),
	}, nil
}

func isVideoExt(ext string) bool {
	_, ok := videoExtensions[strings.ToLower(ext)]
	return ok
}

func isSubtitleExt(ext string) bool {
	_, ok := subtitleExtensions[strings.ToLower(ext)]
	return ok
}

func isMetadataExt(ext string) bool {
	return strings.EqualFold(ext, ".nfo")
}

func makeID(s string) string {
	return idhash.FromString(s)
}

func uniqueAbsDirectories(roots []string) []string {
	seen := make(map[string]struct{}, len(roots))
	out := make([]string, 0, len(roots))
	for _, raw := range roots {
		if strings.TrimSpace(raw) == "" {
			continue
		}
		abs, err := filepath.Abs(raw)
		if err != nil {
			continue
		}
		abs = filepath.Clean(abs)
		key := strings.ToLower(abs)
		if _, ok := seen[key]; ok {
			continue
		}
		seen[key] = struct{}{}
		out = append(out, abs)
	}
	return out
}

func skipWalkError(rootAbs, path string, d fs.DirEntry, walkErr error, skippedDirs *[]string) error {
	if walkErr == nil {
		return nil
	}
	if filepath.Clean(path) == filepath.Clean(rootAbs) {
		return walkErr
	}
	log.Printf("scan skip %s: %v", path, walkErr)
	if d != nil && d.IsDir() {
		if skippedDirs != nil {
			*skippedDirs = append(*skippedDirs, path)
		}
		return fs.SkipDir
	}
	return nil
}

func retainPreviousUnderSkipped(previous map[string]domain.Video, skippedDirs []string, seen map[string]struct{}, out *IncrementalScanResult) {
	if previous == nil || out == nil || len(skippedDirs) == 0 {
		return
	}
	for videoPath, prev := range previous {
		if _, ok := seen[videoPath]; ok {
			continue
		}
		if !pathUnderAny(videoPath, skippedDirs) {
			continue
		}
		seen[videoPath] = struct{}{}
		out.Found = append(out.Found, prev)
		out.Stats.Found++
		out.Stats.Skipped++
	}
}

func pathUnderAny(path string, parents []string) bool {
	path = filepath.Clean(path)
	sep := string(os.PathSeparator)
	for _, parent := range parents {
		parent = filepath.Clean(parent)
		if parent == "" {
			continue
		}
		rel, err := filepath.Rel(parent, path)
		if err != nil {
			continue
		}
		if rel == "." || (rel != ".." && !strings.HasPrefix(rel, ".."+sep)) {
			return true
		}
	}
	return false
}
