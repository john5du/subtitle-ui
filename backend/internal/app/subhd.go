package app

import (
	"context"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/provider"
	"subtitle-ui/backend/internal/provider/subhd"
	"subtitle-ui/backend/internal/subtitle"
)

// SearchSubHD searches SubHD for subtitles matching the video.
// Deprecated in new code: call SearchSubtitleProvider(ctx, provider.IDSubHD, ...).
func (s *Service) SearchSubHD(ctx context.Context, videoID string, opts SubHDSearchOptions) (*subhd.SearchPage, error) {
	return s.SearchSubtitleProvider(ctx, provider.IDSubHD, videoID, opts)
}

// InstallFromSubHD downloads a SubHD subtitle and installs it next to the video.
// Deprecated in new code: call InstallFromSubtitleProvider(ctx, provider.IDSubHD, ...).
func (s *Service) InstallFromSubHD(ctx context.Context, videoID string, sid string, opts SubHDInstallOptions) (domain.Subtitle, error) {
	return s.InstallFromSubtitleProvider(ctx, provider.IDSubHD, videoID, sid, opts)
}

// buildSubHDSourceDetail records SubHD provenance including the detail page URL.
func buildSubHDSourceDetail(sid string, resolved *provider.ResolvedSubtitle, pageURL string) string {
	return buildProviderSourceDetail(provider.IDSubHD, sid, resolved, pageURL)
}

func buildSubHDQuery(video domain.Video) string {
	return buildProviderQuery(video)
}

func inferLabelFromSubHD(resolved *subhd.ResolvedSubtitle) string {
	if resolved == nil {
		return "zh"
	}
	return subtitle.DetectSubtitleLanguageLabel(subtitle.DetectLanguageOptions{
		NameHints:    []string{resolved.FileName, resolved.Source},
		Content:      resolved.Data,
		Format:       resolved.Ext,
		DefaultLabel: "zh",
	})
}

// inferSubtitleLanguageLabel maps free-text names into filename language labels.
func inferSubtitleLanguageLabel(parts ...string) string {
	return subtitle.DetectSubtitleLanguageLabel(subtitle.DetectLanguageOptions{
		NameHints:    parts,
		DefaultLabel: "zh",
	})
}

// sortSubHDResultsPreferBilingual is kept for SubHD-specific callers/tests.
func sortSubHDResultsPreferBilingual(items []subhd.SearchResult) {
	sortSearchResultsPreferBilingual(items)
}

func subHDResultLanguageScore(item subhd.SearchResult) int {
	return searchResultLanguageScore(item)
}

// mapSubHDError is kept for SubHD-specific callers/tests.
func mapSubHDError(err error) error {
	return mapProviderError(err)
}
