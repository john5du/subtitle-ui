package app

import (
	"context"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/provider"
	"subtitle-ui/backend/internal/provider/subhd"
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
