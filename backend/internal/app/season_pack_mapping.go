package app

import (
	"fmt"
	"path"
	"slices"
	"strings"

	"subtitle-ui/backend/internal/archive"
	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/episode"
	"subtitle-ui/backend/internal/subtitle"
)

func choosePreferredArchiveEntry(entries []archive.Entry, langPref, formatPref string) archive.Entry {
	matchesFormat := func(e archive.Entry) bool {
		return strings.ToLower(path.Ext(e.FileName)) == formatPref
	}
	// Fall back to all formats if the requested one is unavailable.
	filterFormat := formatPref != "" && formatPref != "any" && slices.ContainsFunc(entries, matchesFormat)
	wanted := langPref
	if wanted == "" || wanted == "any" {
		wanted = "bilingual"
	}

	var best archive.Entry
	bestRank := -1
	for _, e := range entries {
		if filterFormat && !matchesFormat(e) {
			continue
		}
		lang := subtitle.DetectLanguageType(e.Path + " " + e.FileName)
		rank := 0
		switch {
		case lang == wanted:
			rank = 2
		case langPref == "bilingual" && lang == "simplified":
			// Only an explicit bilingual preference falls back to simplified.
			rank = 1
		}
		if rank > bestRank || (rank == bestRank && e.Path < best.Path) {
			best, bestRank = e, rank
		}
	}
	return best
}

func suggestSeasonPackMappings(
	videos []domain.Video,
	entries []archive.Entry,
	langPref, formatPref, label string,
	skipExisting bool,
	defaultSeason int,
) ([]SubHDSeasonSuggestedMapping, []string) {
	notices := make([]string, 0)
	// Group entries by SxxExx (episode-only names use defaultSeason when set).
	bySE := map[episode.Match][]archive.Entry{}
	unparsed := 0
	for _, e := range entries {
		se := episode.Parse(e.Path+" "+e.FileName, defaultSeason)
		if se == nil {
			unparsed++
			continue
		}
		// When scoped to a season, ignore pack entries that clearly belong to another season.
		if defaultSeason > 0 && se.Season != defaultSeason {
			continue
		}
		bySE[*se] = append(bySE[*se], e)
	}
	if unparsed > 0 {
		notices = append(notices, fmt.Sprintf("%d archive entries have no detectable episode number", unparsed))
	}

	// If several videos match an episode, prefer the first by path.
	videosBySE := map[episode.Match]domain.Video{}
	for _, v := range videos {
		se := videoSeasonEpisode(v)
		if se == nil {
			continue
		}
		if defaultSeason > 0 && se.Season != defaultSeason {
			continue
		}
		if previous, ok := videosBySE[*se]; !ok || v.Path < previous.Path {
			videosBySE[*se] = v
		}
	}

	suggested := make([]SubHDSeasonSuggestedMapping, 0)
	for key, video := range videosBySE {
		entryList := bySE[key]
		if len(entryList) == 0 {
			continue
		}
		chosen := choosePreferredArchiveEntry(entryList, langPref, formatPref)
		if chosen.Path == "" {
			continue
		}
		entryLabel := label
		if entryLabel == "" {
			entryLabel = inferLabelFromName(chosen.Path + " " + chosen.FileName)
		}
		mapping := SubHDSeasonSuggestedMapping{
			VideoID:      video.ID,
			ArchiveEntry: chosen.Path,
			Label:        entryLabel,
		}
		if skipExisting && videoHasBilingualSubtitle(video) {
			mapping.Skipped = true
			mapping.Reason = "already has bilingual subtitle"
		} else if skipExisting && len(video.Subtitles) > 0 && !subtitle.IsBilingualLanguage(entryLabel) {
			mapping.Skipped = true
			mapping.Reason = "already has subtitles"
		}
		suggested = append(suggested, mapping)
	}

	if len(suggested) == 0 {
		notices = append(notices, "no episode mappings could be auto-suggested")
	}
	return suggested, notices
}

func inferLabelFromName(name string) string {
	return subtitle.DetectSubtitleLanguageLabel(subtitle.DetectLanguageOptions{
		NameHints:    []string{name},
		DefaultLabel: "zh",
	})
}
