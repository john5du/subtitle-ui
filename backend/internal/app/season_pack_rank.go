package app

import (
	"fmt"
	"strings"

	"subtitle-ui/backend/internal/episode"
	"subtitle-ui/backend/internal/provider"
)

func pickDoubanIDFromSearch(items []provider.SearchResult, query string, season int) string {
	type scored struct {
		id    string
		score int
	}
	counts := map[string]int{}
	best := scored{}
	qLower := strings.ToLower(query)
	for _, item := range items {
		id := strings.TrimSpace(item.DoubanID)
		if id == "" {
			continue
		}
		counts[id]++
		score := counts[id] * 2
		text := strings.ToLower(item.Title + " " + item.Version)
		if season >= 0 {
			token := fmt.Sprintf("s%02d", season)
			tokenAlt := fmt.Sprintf("s%d", season)
			if strings.Contains(text, token) || strings.Contains(text, tokenAlt) {
				score += 5
			}
			// Chinese season markers
			if strings.Contains(item.Title, fmt.Sprintf("第%d季", season)) ||
				strings.Contains(item.Title, fmt.Sprintf("第%02d季", season)) ||
				strings.Contains(item.Title, "第一季") && season == 1 {
				score += 4
			}
		}
		// Prefer titles overlapping query tokens
		for _, part := range strings.Fields(qLower) {
			if len(part) >= 3 && strings.Contains(text, part) {
				score++
			}
		}
		if score > best.score || (score == best.score && (best.id == "" || id < best.id)) {
			best = scored{id: id, score: score}
		}
	}
	return best.id
}

// ScoreSubHDSeasonPack ranks a search result as a likely season pack (higher is better).
func ScoreSubHDSeasonPack(item provider.SearchResult, season int) int {
	if !item.Installable {
		return -1000
	}
	text := strings.ToLower(item.Title + " " + item.Version + " " + item.Format)
	score := 0
	for _, lang := range item.Langs {
		l := strings.ToLower(lang)
		if strings.Contains(l, "简") || strings.Contains(l, "双") || strings.Contains(l, "中") {
			score += 3
		}
		if strings.Contains(l, "英") {
			score += 1
		}
	}
	packHints := []string{"合集", "整季", "pack", "complete", "season", "全集"}
	for _, h := range packHints {
		if strings.Contains(text, h) {
			score += 4
		}
	}
	if season >= 0 {
		token := fmt.Sprintf("s%02d", season)
		tokenAlt := fmt.Sprintf("s%d", season)
		if strings.Contains(text, token) || strings.Contains(text, tokenAlt) {
			score += 5
		}
		// Penalize clear single-episode markers for other episodes.
		if episode.HasSeasonEpisodeToken(text) && !strings.Contains(text, "合集") && !strings.Contains(text, "pack") {
			score -= 2
		}
	}
	format := strings.ToLower(strings.TrimSpace(item.Format))
	switch format {
	case "", "zip", "rar", "7z":
		score += 2
	case "ass", "ssa", "srt":
		score += 1
	case "sup":
		score -= 5
	}
	return score
}
