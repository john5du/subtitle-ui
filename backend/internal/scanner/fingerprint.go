package scanner

import (
	"crypto/sha256"
	"encoding/hex"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"subtitle-ui/backend/internal/domain"
)

const fingerprintVersion = "fp3"

// ComputeMediaFingerprint builds a stable disk fingerprint for video + NFO +
// sidecar subtitles (no content reads). posterPath may be empty.
func ComputeMediaFingerprint(videoPath string, mediaType string, posterPath string) (fp string, size int64, modTime time.Time, err error) {
	return NewDirIndex().ComputeMediaFingerprint(videoPath, mediaType, posterPath)
}

func nfoCandidatePaths(dir string, base string, mediaType string) []string {
	out := []string{
		filepath.Join(dir, base+".nfo"),
		filepath.Join(dir, "movie.nfo"),
	}
	if mediaType == domain.MediaTypeTV {
		currentDir := dir
		for i := 0; i < 3; i++ {
			out = append(out, filepath.Join(currentDir, "tvshow.nfo"))
			parent := filepath.Dir(currentDir)
			if parent == currentDir {
				break
			}
			currentDir = parent
		}
	}
	return out
}

type fingerprintEntry struct {
	path    string
	size    int64
	modNano int64
}

// ScannedPosterVersion uses just the final poster component of the stored
// fingerprint. Listing a page needs no filesystem stats and changing a
// subtitle does not invalidate the browser's poster cache.
func ScannedPosterVersion(fingerprint string) string {
	i := strings.LastIndex(fingerprint, "|p:")
	if i < 0 || i+3 == len(fingerprint) {
		return ""
	}
	return posterVersion(fingerprint[i+3:])
}

func PosterFileVersion(path string, info os.FileInfo) string {
	return posterVersion(fileFingerprint(strings.ToLower(filepath.Clean(path)), info))
}

func fileFingerprint(clean string, info os.FileInfo) string {
	return clean + ":" + strconv.FormatInt(info.Size(), 10) + ":" + strconv.FormatInt(info.ModTime().UnixNano(), 10)
}

func posterVersion(key string) string {
	sum := sha256.Sum256([]byte(key))
	return hex.EncodeToString(sum[:12])
}
