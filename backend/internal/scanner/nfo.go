package scanner

import (
	"encoding/xml"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

type nfoMetadata struct {
	Season        string `xml:"season"`
	Episode       string `xml:"episode"`
	Title         string `xml:"title"`
	OriginalTitle string `xml:"originaltitle"`
	Year          string `xml:"year"`
	ImdbID        string `xml:"imdb_id"`
	TmdbID        string `xml:"tmdbid"`
	Aired         string `xml:"aired"`
	Premiered     string `xml:"premiered"`
	ReleaseDate   string `xml:"releasedate"`
}

func readVideoMetadata(dir string, base string, tv bool) (nfoMetadata, string) {
	directCandidates := []string{
		filepath.Join(dir, base+".nfo"),
		filepath.Join(dir, "movie.nfo"),
	}
	for i, path := range directCandidates {
		metadata, ok := parseNFO(path)
		if !tv || i != 0 {
			metadata.Season, metadata.Episode = "", ""
		}
		if ok {
			return metadata, "nfo"
		}
		// A per-episode sidecar can supply just one of the two numbers.
		// Preserve that hint even when the series NFO supplies the title.
		season, seasonErr := strconv.Atoi(strings.TrimSpace(metadata.Season))
		episode, episodeErr := strconv.Atoi(strings.TrimSpace(metadata.Episode))
		if (seasonErr == nil && season >= 0) || (episodeErr == nil && episode > 0) {
			return metadata, "nfo"
		}
	}
	return nfoMetadata{}, ""
}

func readTVSeriesMetadata(dir string) (nfoMetadata, string) {
	currentDir := dir
	for i := 0; i < 3; i++ {
		if metadata, ok := parseNFO(filepath.Join(currentDir, "tvshow.nfo")); ok {
			return metadata, "nfo"
		}
		parent := filepath.Dir(currentDir)
		if parent == currentDir {
			break
		}
		currentDir = parent
	}
	return nfoMetadata{}, ""
}

func parseNFO(path string) (nfoMetadata, bool) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nfoMetadata{}, false
	}
	var parsed nfoMetadata
	if err := xml.Unmarshal(data, &parsed); err != nil {
		return nfoMetadata{}, false
	}
	parsed.Title = strings.TrimSpace(parsed.Title)
	parsed.OriginalTitle = strings.TrimSpace(parsed.OriginalTitle)
	parsed.Year = strings.TrimSpace(parsed.Year)
	parsed.ImdbID = strings.TrimSpace(parsed.ImdbID)
	parsed.TmdbID = strings.TrimSpace(parsed.TmdbID)
	parsed.Aired = strings.TrimSpace(parsed.Aired)
	parsed.Premiered = strings.TrimSpace(parsed.Premiered)
	parsed.ReleaseDate = strings.TrimSpace(parsed.ReleaseDate)
	if parsed.Title == "" {
		parsed.Title = parsed.OriginalTitle
	}
	if parsed.Title == "" && parsed.OriginalTitle == "" && parsed.Year == "" && parsed.ImdbID == "" && parsed.TmdbID == "" {
		return parsed, false
	}
	return parsed, true
}

// normalizeNFODate returns YYYY-MM-DD so dates sort lexicographically, or ""
// when the value is missing or not a valid calendar date.
func normalizeNFODate(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	if len(raw) > 10 {
		raw = raw[:10]
	}
	candidate := raw
	if len(candidate) < 10 {
		parts := strings.Split(candidate, "-")
		if len(parts) == 3 && len(parts[0]) == 4 {
			candidate = parts[0] + "-" + leftPadDatePart(parts[1]) + "-" + leftPadDatePart(parts[2])
		}
	}
	if t, err := time.Parse("2006-01-02", candidate); err == nil {
		return t.Format("2006-01-02")
	}
	return ""
}

func leftPadDatePart(part string) string {
	if len(part) == 1 {
		return "0" + part
	}
	return part
}

func firstNFODate(values ...string) string {
	for _, value := range values {
		if normalized := normalizeNFODate(value); normalized != "" {
			return normalized
		}
	}
	return ""
}
