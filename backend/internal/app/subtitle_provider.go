package app

import (
	"context"
	"errors"
	"fmt"
	"path/filepath"
	"sort"
	"strings"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/provider"
	"subtitle-ui/backend/internal/subtitle"
)

// SubtitleSearchOptions controls provider-agnostic search options.
type SubtitleSearchOptions struct {
	Query string
	Page  int
}

// SubtitleInstallOptions controls install path labeling / replace / archive entry.
type SubtitleInstallOptions struct {
	Label        string
	ReplaceID    string
	ArchiveEntry string
}

// Legacy SubHD names retained for existing REST/MCP callers.
type (
	SubHDSearchOptions  = SubtitleSearchOptions
	SubHDInstallOptions = SubtitleInstallOptions
)

// SubtitleProviderInfo describes a registered provider (discovery endpoint / future UI).
type SubtitleProviderInfo struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	Enabled      bool     `json:"enabled"`
	Capabilities []string `json:"capabilities,omitempty"`
}

// ListSubtitleProviders returns registered providers in registration order.
func (s *Service) ListSubtitleProviders() []SubtitleProviderInfo {
	if s == nil || s.providers == nil {
		return []SubtitleProviderInfo{}
	}
	sources := s.providers.List()
	out := make([]SubtitleProviderInfo, 0, len(sources))
	for _, src := range sources {
		info := SubtitleProviderInfo{
			ID:      src.ID(),
			Name:    src.Name(),
			Enabled: src.Enabled(),
		}
		caps := []string{"search", "download"}
		if _, ok := src.(provider.TitlePackSource); ok {
			caps = append(caps, provider.CapabilitySeasonPacks)
		} else if _, ok := src.(provider.SeasonPackSource); ok {
			caps = append(caps, provider.CapabilitySeasonPacks)
		}
		if _, ok := src.(subHDWechatProvider); ok {
			caps = append(caps, provider.CapabilityVerificationGate)
		}
		info.Capabilities = caps
		out = append(out, info)
	}
	return out
}

func (s *Service) subtitleProvider(id string) provider.Source {
	if s == nil || s.providers == nil {
		return nil
	}
	src, _ := s.providers.Get(provider.NormalizeID(id))
	return src
}

func (s *Service) resolveSubtitleProvider(id string) (provider.Source, error) {
	pid := provider.NormalizeID(id)
	if pid == "" {
		return nil, fmt.Errorf("%w: missing provider id", ErrBadRequest)
	}
	src := s.subtitleProvider(pid)
	if src == nil {
		return nil, fmt.Errorf("%w: subtitle provider %s", ErrNotFound, pid)
	}
	return src, nil
}

func (s *Service) resolveEnabledSubtitleProvider(id string) (provider.Source, error) {
	src, err := s.resolveSubtitleProvider(id)
	if err != nil {
		return nil, err
	}
	if !src.Enabled() {
		return nil, ErrProviderDisabled
	}
	return src, nil
}

// SearchSubtitleProvider searches any registered provider for subtitles matching the video.
func (s *Service) SearchSubtitleProvider(ctx context.Context, providerID string, videoID string, opts SubtitleSearchOptions) (*provider.SearchPage, error) {
	src, err := s.resolveEnabledSubtitleProvider(providerID)
	if err != nil {
		return nil, err
	}
	video, err := s.GetVideo(videoID)
	if err != nil {
		return nil, err
	}
	query := strings.TrimSpace(opts.Query)
	if query == "" {
		query = buildProviderQuery(video)
	}
	if query == "" {
		return nil, fmt.Errorf("%w: empty search query", ErrBadRequest)
	}
	page := opts.Page
	if page < 1 {
		page = 1
	}
	maxPages := s.cfg.SubHDSearchMaxPages
	if maxPages < 1 {
		maxPages = 1
	}
	if page > maxPages {
		return nil, fmt.Errorf("%w: page exceeds max search pages (%d)", ErrBadRequest, maxPages)
	}
	result, err := src.Search(ctx, query, page)
	if err != nil {
		return nil, mapProviderError(err)
	}
	if result != nil {
		if result.Provider == "" {
			result.Provider = src.ID()
		}
		fillSearchResultPageURLs(src, result.Items)
		sortSearchResultsPreferBilingual(result.Items)
	}
	return result, nil
}

func fillSearchResultPageURLs(src provider.Source, items []provider.SearchResult) {
	if src == nil {
		return
	}
	for i := range items {
		if items[i].PageURL == "" && items[i].SID != "" {
			items[i].PageURL = src.PageURL(items[i].SID)
		}
	}
}

// InstallFromSubtitleProvider downloads a subtitle from any provider and installs it next to the video.
func (s *Service) InstallFromSubtitleProvider(ctx context.Context, providerID string, videoID string, sid string, opts SubtitleInstallOptions) (domain.Subtitle, error) {
	src, err := s.resolveEnabledSubtitleProvider(providerID)
	if err != nil {
		return domain.Subtitle{}, err
	}
	sid = strings.TrimSpace(sid)
	if sid == "" {
		return domain.Subtitle{}, fmt.Errorf("%w: missing sid", ErrBadRequest)
	}
	if _, err := s.GetVideo(videoID); err != nil {
		return domain.Subtitle{}, err
	}

	dl, err := src.Download(ctx, sid)
	if err != nil {
		s.recordOpCtx(ctx, "download", videoID, "", "", "error", err.Error())
		return domain.Subtitle{}, mapProviderError(err)
	}

	resolved, err := provider.ResolveInstallable(dl, opts.ArchiveEntry)
	if err != nil {
		s.recordOpCtx(ctx, "download", videoID, "", "", "error", err.Error())
		return domain.Subtitle{}, mapProviderError(err)
	}

	return s.installResolvedSubtitle(ctx, src.ID(), src.PageURL(sid), videoID, sid, resolved, opts)
}

func (s *Service) installResolvedSubtitle(ctx context.Context, providerID, pageURL, videoID, sid string, resolved *provider.ResolvedSubtitle, opts SubtitleInstallOptions) (domain.Subtitle, error) {
	if resolved == nil || len(resolved.Data) == 0 {
		return domain.Subtitle{}, fmt.Errorf("%w: empty subtitle payload", ErrBadRequest)
	}
	ext := strings.ToLower(resolved.Ext)
	if !subtitle.IsValidExtension(ext) {
		return domain.Subtitle{}, ErrInvalidFileType
	}

	label := subtitle.DetectSubtitleLanguageLabel(subtitle.DetectLanguageOptions{
		ExplicitLabel: opts.Label,
		NameHints:     []string{resolved.FileName, resolved.Source},
		Content:       resolved.Data,
		Format:        ext,
		DefaultLabel:  "zh",
	})
	return s.installPreparedSubtitle(ctx, videoID, preparedSubtitle{
		data: resolved.Data, ext: ext, label: label, replaceID: opts.ReplaceID,
		source: subtitleSourceOverride{
			Source:       domain.SubtitleSourceDownload,
			SourceDetail: buildProviderSourceDetail(providerID, sid, resolved, pageURL),
		},
		meta: map[string]any{"sid": sid},
	})
}

// buildProviderSourceDetail records provenance including the provider detail page URL.
func buildProviderSourceDetail(providerID, sid string, resolved *provider.ResolvedSubtitle, pageURL string) string {
	detail := fmt.Sprintf("%s:%s", strings.TrimSpace(providerID), strings.TrimSpace(sid))
	if resolved != nil {
		if base := filepath.Base(resolved.FileName); base != "" && base != "." {
			detail = detail + ":" + base
		}
	}
	if u := strings.TrimSpace(pageURL); u != "" {
		detail = detail + "\n" + u
	}
	return detail
}

func buildProviderQuery(video domain.Video) string {
	var title string
	if video.MediaType == domain.MediaTypeTV {
		title = strings.TrimSpace(video.SeriesOriginalTitle)
		if title == "" {
			title = strings.TrimSpace(video.SeriesTitle)
		}
	}
	if title == "" {
		title = strings.TrimSpace(video.OriginalTitle)
	}
	if title == "" {
		title = strings.TrimSpace(video.Title)
	}
	if title == "" {
		title = strings.TrimSpace(strings.TrimSuffix(video.FileName, filepath.Ext(video.FileName)))
	}

	parts := make([]string, 0, 3)
	if title != "" {
		parts = append(parts, title)
	}
	if video.MediaType != domain.MediaTypeTV {
		if y := strings.TrimSpace(video.Year); y != "" {
			parts = append(parts, y)
		}
	}
	if episode := parseSeasonEpisodeNumbers(video.FileName); episode != nil {
		parts = append(parts, fmt.Sprintf("S%02dE%02d", episode.Season, episode.Episode))
	}
	if len(parts) == 0 {
		if id := strings.TrimSpace(video.ImdbID); id != "" {
			return id
		}
		if id := strings.TrimSpace(video.SeriesImdbID); id != "" {
			return id
		}
	}
	return strings.Join(parts, " ")
}

// sortSearchResultsPreferBilingual stable-sorts search hits: bilingual first, then simplified, then rest.
func sortSearchResultsPreferBilingual(items []provider.SearchResult) {
	if len(items) < 2 {
		return
	}
	type ranked struct {
		item  provider.SearchResult
		score int
		idx   int
	}
	rankedItems := make([]ranked, len(items))
	for i, item := range items {
		rankedItems[i] = ranked{item: item, score: searchResultLanguageScore(item), idx: i}
	}
	sort.SliceStable(rankedItems, func(i, j int) bool {
		if rankedItems[i].score != rankedItems[j].score {
			return rankedItems[i].score > rankedItems[j].score
		}
		return rankedItems[i].idx < rankedItems[j].idx
	})
	for i := range rankedItems {
		items[i] = rankedItems[i].item
	}
}

func searchResultLanguageScore(item provider.SearchResult) int {
	blob := strings.Join(item.Langs, " ") + " " + item.Title + " " + item.Version
	switch subtitle.DetectLanguageType(blob) {
	case "bilingual":
		return 100
	case "simplified":
		return 60
	case "traditional":
		return 50
	case "english":
		return 20
	default:
		// Still boost explicit 双语 tags in langs.
		for _, lang := range item.Langs {
			if strings.Contains(lang, "双语") {
				return 100
			}
			if strings.Contains(lang, "简体") {
				return 60
			}
		}
		return 0
	}
}

// videoHasBilingualSubtitle reports whether any track is already bilingual.
func videoHasBilingualSubtitle(video domain.Video) bool {
	for _, sub := range video.Subtitles {
		if subtitle.IsBilingualLanguage(sub.Language) {
			return true
		}
	}
	return false
}

// mapProviderError maps shared provider error categories to app/HTTP errors.
// Provider-specific user guidance travels in provider.MessageError text.
func mapProviderError(err error) error {
	if err == nil {
		return nil
	}
	switch {
	case errors.Is(err, provider.ErrDisabled):
		return ErrProviderDisabled
	case errors.Is(err, provider.ErrUnauthorized):
		return fmt.Errorf("%w: %v", ErrBadRequest, err)
	case errors.Is(err, provider.ErrNotFound):
		return fmt.Errorf("%w: %v", ErrNotFound, err)
	case errors.Is(err, provider.ErrRateLimited),
		errors.Is(err, provider.ErrVerificationRequired),
		errors.Is(err, provider.ErrDailyLimitReached):
		return fmt.Errorf("%w: %v", ErrBadRequest, err)
	case errors.Is(err, provider.ErrUnsupportedArchive),
		errors.Is(err, provider.ErrNoSubtitleInArchive):
		return fmt.Errorf("%w: %v", ErrBadRequest, err)
	case errors.Is(err, provider.ErrMultipleEntries):
		var multi *provider.MultipleEntriesError
		if errors.As(err, &multi) {
			return &ArchiveMultipleEntriesError{Entries: multi.Entries}
		}
		return fmt.Errorf("%w: %v", ErrBadRequest, err)
	case errors.Is(err, provider.ErrNotInstallable):
		return fmt.Errorf("%w: %v", ErrInvalidFileType, err)
	case errors.Is(err, provider.ErrEmptyID),
		errors.Is(err, provider.ErrEmptyQuery),
		errors.Is(err, provider.ErrTokenExpired):
		return fmt.Errorf("%w: %v", ErrBadRequest, err)
	default:
		return err
	}
}
