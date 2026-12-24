package app

import (
	"context"
	"fmt"
	"path/filepath"
	"sort"
	"strings"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/provider"
)

// BuildSubHDSeasonQuery builds a season-level search query (no episode).
func BuildSubHDSeasonQuery(video domain.Video, season int) string {
	title := seriesTitleForSubHD(video)
	if title == "" {
		return ""
	}
	if season < 0 {
		if se := parseSeasonEpisodeNumbers(video.FileName); se != nil {
			season = se.Season
		}
	}
	if season < 0 {
		return title
	}
	return fmt.Sprintf("%s S%02d", title, season)
}

func seriesTitleForSubHD(video domain.Video) string {
	if video.MediaType == domain.MediaTypeTV {
		if t := strings.TrimSpace(video.SeriesOriginalTitle); t != "" {
			return t
		}
		if t := strings.TrimSpace(video.SeriesTitle); t != "" {
			return t
		}
	}
	if t := strings.TrimSpace(video.OriginalTitle); t != "" {
		return t
	}
	if t := strings.TrimSpace(video.Title); t != "" {
		return t
	}
	return strings.TrimSpace(strings.TrimSuffix(video.FileName, filepath.Ext(video.FileName)))
}

// SubHDSeasonPacksResult is the response for season-pack search (title-page 合集 only).
type SubHDSeasonPacksResult struct {
	Provider     string                  `json:"provider,omitempty"`
	Query        string                  `json:"query"`
	Season       int                     `json:"season"`
	DoubanID     string                  `json:"doubanId,omitempty"`
	TitlePageURL string                  `json:"titlePageUrl,omitempty"`
	Title        string                  `json:"title,omitempty"`
	Items        []provider.SearchResult `json:"items"`
	Message      string                  `json:"message,omitempty"`
}

// SubHDSeasonPacksOptions controls season-pack listing.
type SubHDSeasonPacksOptions struct {
	Query  string
	Season int
}

// SearchSubHDSeasonPacks resolves the SubHD /d/{douban} title page and returns only 合集 listings.
func (s *Service) SearchSubHDSeasonPacks(ctx context.Context, videoID string, opts SubHDSeasonPacksOptions) (SubHDSeasonPacksResult, error) {
	return s.SearchSubtitleProviderSeasonPacks(ctx, provider.IDSubHD, videoID, opts)
}

// SearchSubtitleProviderSeasonPacks lists season packs for providers that
// support title-page pack listings (provider.TitlePackSource).
func (s *Service) SearchSubtitleProviderSeasonPacks(ctx context.Context, providerID string, videoID string, opts SubHDSeasonPacksOptions) (SubHDSeasonPacksResult, error) {
	src, err := s.resolveEnabledSubtitleProvider(providerID)
	if err != nil {
		return SubHDSeasonPacksResult{}, err
	}
	packSource, hasTitlePage := src.(provider.TitlePackSource)
	seasonPackSource, hasSeasonSearch := src.(provider.SeasonPackSource)
	if !hasTitlePage && !hasSeasonSearch {
		return SubHDSeasonPacksResult{}, fmt.Errorf("%w: season packs", ErrProviderCapability)
	}
	video, err := s.GetVideo(videoID)
	if err != nil {
		return SubHDSeasonPacksResult{}, err
	}
	season := opts.Season
	if season < 0 {
		season = -1
	}
	query := strings.TrimSpace(opts.Query)
	if query == "" {
		query = BuildSubHDSeasonQuery(video, season)
	}
	if query == "" {
		return SubHDSeasonPacksResult{}, fmt.Errorf("%w: empty search query", ErrBadRequest)
	}

	if hasSeasonSearch {
		page, err := seasonPackSource.SearchSeasonPacks(ctx, query, season, 1)
		if err != nil {
			return SubHDSeasonPacksResult{}, mapProviderError(err)
		}
		items := []provider.SearchResult{}
		if page != nil {
			items = page.Items
			if page.Query != "" {
				query = page.Query
			}
		}
		fillSearchResultPageURLs(src, items)
		sortPackCandidatesFirst(items)
		sortSearchResultsPreferBilingual(items)
		msg := ""
		if len(items) == 0 {
			msg = fmt.Sprintf("no season pack candidates found on %s", src.Name())
		}
		return SubHDSeasonPacksResult{
			Provider: src.ID(),
			Query:    query,
			Season:   season,
			Items:    items,
			Message:  msg,
		}, nil
	}

	page, err := s.SearchSubtitleProvider(ctx, src.ID(), videoID, SubtitleSearchOptions{Query: query, Page: 1})
	if err != nil {
		return SubHDSeasonPacksResult{}, err
	}
	doubanID := pickDoubanIDFromSearch(page.Items, query, season)
	if doubanID == "" {
		return SubHDSeasonPacksResult{
			Provider: src.ID(),
			Query:    query,
			Season:   season,
			Items:    []provider.SearchResult{},
			Message:  fmt.Sprintf("cannot resolve %s title page (no title id in search results)", src.Name()),
		}, nil
	}

	titlePage, err := packSource.ListTitlePacks(ctx, doubanID)
	if err != nil {
		return SubHDSeasonPacksResult{}, mapProviderError(err)
	}
	items := titlePage.Packs
	if items == nil {
		items = []provider.SearchResult{}
	}
	// Prefer packs that look like the requested season when multiple exist.
	if season >= 0 {
		items = sortPacksForSeason(items, season)
	}
	// Within season ranking, prefer bilingual listings.
	sortSearchResultsPreferBilingual(items)
	msg := ""
	if len(items) == 0 {
		msg = fmt.Sprintf("no season packs on %s title page", src.Name())
	}
	titlePageURL := ""
	if src.ID() == provider.IDSubHD {
		titlePageURL = "/d/" + doubanID
	}
	return SubHDSeasonPacksResult{
		Provider:     src.ID(),
		Query:        query,
		Season:       season,
		DoubanID:     doubanID,
		TitlePageURL: titlePageURL,
		Title:        titlePage.Title,
		Items:        items,
		Message:      msg,
	}, nil
}

// sortPackCandidatesFirst stable-sorts multi-file search results ahead of singles.
func sortPackCandidatesFirst(items []provider.SearchResult) {
	if len(items) < 2 {
		return
	}
	sort.SliceStable(items, func(i, j int) bool {
		pi := items[i].PackCandidate || items[i].FileCount > 1
		pj := items[j].PackCandidate || items[j].FileCount > 1
		return pi && !pj
	})
}
