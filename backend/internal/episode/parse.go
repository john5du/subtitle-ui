package episode

import (
	"path"
	"regexp"
	"strconv"
	"strings"
)

type Match struct {
	Season  int
	Episode int
}

var (
	reSE         = regexp.MustCompile(`(?i)\bS(\d{1,2})E(\d{1,3})\b`)
	reNxNN       = regexp.MustCompile(`(?i)\b(\d{1,2})x(\d{1,3})\b`)
	reSeasonEp   = regexp.MustCompile(`(?i)\bseason[\s._-]*(\d{1,2})[\s._-]*episode[\s._-]*(\d{1,3})\b`)
	reEpOnly     = regexp.MustCompile(`(?i)\b(?:ep|e|episode)[\s._-]*(\d{1,3})\b`)
	reChineseEp  = regexp.MustCompile(`第\s*(\d{1,3})\s*[集话話]`)
	reSeasonOnly = regexp.MustCompile(`(?i)\b(?:season[\s._-]*(\d{1,2})|s(\d{1,2}))\b|第\s*(\d{1,2})\s*季`)
	// Bare episode: "01", "01.chs", "01_简体" — leading 1–3 digits, optional tag after separator.
	reBareEpisode = regexp.MustCompile(`(?i)^0*(\d{1,3})(?:$|[._\-\s\[(].*)`)
)

const maxReasonableEpisode = 200

// HasSeasonEpisodeToken identifies explicit SxxExx markers in provider descriptions.
func HasSeasonEpisodeToken(text string) bool { return reSE.MatchString(text) }

// Parse accepts a default season for episode-only entries in a subtitle pack.
func Parse(text string, defaultSeason int) *Match {
	for _, re := range []*regexp.Regexp{reSE, reNxNN, reSeasonEp} {
		m := re.FindStringSubmatch(text)
		if len(m) < 3 {
			continue
		}
		s, err1 := strconv.Atoi(m[1])
		e, err2 := strconv.Atoi(m[2])
		if err1 != nil || err2 != nil {
			continue
		}
		if !validEpisodeNumber(e) {
			continue
		}
		return &Match{Season: s, Episode: e}
	}

	season := extractSeasonHint(text)
	if season < 0 && defaultSeason > 0 {
		season = defaultSeason
	}
	if season >= 0 {
		episode := extractEpisodeOnly(text)
		if episode == 0 {
			episode = extractBareEpisodeNumber(text)
		}
		if episode > 0 {
			return &Match{Season: season, Episode: episode}
		}
	}

	return nil
}

func validEpisodeNumber(e int) bool {
	return e >= 1 && e <= maxReasonableEpisode
}

func extractSeasonHint(text string) int {
	m := reSeasonOnly.FindStringSubmatch(text)
	if m == nil {
		return -1
	}
	for _, raw := range m[1:] {
		if raw != "" {
			n, _ := strconv.Atoi(raw)
			return n
		}
	}
	return -1
}

// Resolve combines per-episode NFO fields with local hints. The season being
// browsed is never evidence about a video. Zero is a valid specials season.
func Resolve(file, dir, title, nfoSeason, nfoEpisode string) *Match {
	season, err := strconv.Atoi(strings.TrimSpace(nfoSeason))
	if err != nil || season < 0 || season > 9999 {
		season = -1
	}
	number, _ := strconv.Atoi(strings.TrimSpace(nfoEpisode))
	if number < 1 || number > 9999 {
		number = 0
	}
	if season >= 0 && number > 0 {
		return &Match{season, number}
	}

	if parsed := Parse(file, 0); parsed != nil {
		if season < 0 {
			season = parsed.Season
		}
		if number == 0 {
			number = parsed.Episode
		}
	}
	if season < 0 {
		season = extractSeasonHint(file)
	}
	if season < 0 {
		season = extractSeasonHint(path.Base(strings.ReplaceAll(dir, "\\", "/")))
	}
	if number == 0 {
		number = extractEpisodeOnly(file)
	}
	if number == 0 {
		number = extractBareEpisodeNumber(file)
	}
	if season < 0 || number == 0 {
		if parsed := Parse(title, 0); parsed != nil {
			if season < 0 {
				season = parsed.Season
			}
			if number == 0 {
				number = parsed.Episode
			}
		} else if number == 0 {
			number = extractEpisodeOnly(title)
		}
	}
	if season < 0 || number == 0 {
		return nil
	}
	return &Match{season, number}
}

func extractEpisodeOnly(text string) int {
	if m := reChineseEp.FindStringSubmatch(text); len(m) >= 2 {
		e, err := strconv.Atoi(m[1])
		if err == nil && validEpisodeNumber(e) {
			return e
		}
	}
	if m := reEpOnly.FindStringSubmatch(text); len(m) >= 2 {
		e, err := strconv.Atoi(m[1])
		if err == nil && validEpisodeNumber(e) {
			return e
		}
	}
	return 0
}

// extractBareEpisodeNumber looks at path segments and basename for bare episode nums
// like "01.srt", "01.chs.ass", "S01/02/xxx.srt".
func extractBareEpisodeNumber(text string) int {
	normalized := strings.ReplaceAll(text, "\\", "/")
	// Prefer file basename first, then path segments (deepest first).
	candidates := make([]string, 0, 4)
	base := path.Base(normalized)
	if base != "" && base != "." && base != "/" {
		candidates = append(candidates, stripKnownExt(base))
	}
	parts := strings.Split(normalized, "/")
	for i := len(parts) - 1; i >= 0; i-- {
		p := strings.TrimSpace(parts[i])
		if p == "" || p == base {
			continue
		}
		candidates = append(candidates, stripKnownExt(p))
	}

	for _, c := range candidates {
		c = strings.TrimSpace(c)
		if c == "" {
			continue
		}
		m := reBareEpisode.FindStringSubmatch(c)
		if len(m) < 2 {
			continue
		}
		e, err := strconv.Atoi(m[1])
		if err != nil || !validEpisodeNumber(e) {
			continue
		}
		return e
	}
	return 0
}

func stripKnownExt(name string) string {
	lower := strings.ToLower(name)
	for _, ext := range []string{".ass", ".ssa", ".srt", ".vtt", ".sub", ".sup", ".idx"} {
		if strings.HasSuffix(lower, ext) {
			return name[:len(name)-len(ext)]
		}
	}
	return name
}
