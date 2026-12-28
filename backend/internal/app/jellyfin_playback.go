package app

import (
	"context"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/provider/jellyfin"
)

// AttachJellyfinPlayback never waits on Jellyfin, even when the cache is cold.
func (s *Service) AttachJellyfinPlayback(ctx context.Context, videos []domain.Video) {
	if s == nil || len(videos) == 0 || (ctx != nil && ctx.Err() != nil) {
		return
	}
	client := s.jellyfinClient()
	if client == nil || !client.Enabled() {
		return
	}
	byPath, pending := client.CachedPlayback()
	for i := range videos {
		videos[i].Playback = lookupPlayback(client, videos[i].Path, byPath)
		videos[i].PlaybackPending = pending
	}
}

// VideoPlayback waits for an outstanding refresh independently of the library
// response. The caller only needs to update badges for the requested IDs.
func (s *Service) VideoPlayback(ctx context.Context, ids []string) (map[string]*domain.VideoPlayback, error) {
	out := make(map[string]*domain.VideoPlayback, len(ids))
	client := s.jellyfinClient()
	if client == nil || !client.Enabled() {
		return out, nil
	}
	byPath, err := client.PlaybackByPath(ctx)
	if err != nil {
		return out, nil
	}
	paths, err := s.store.VideoPaths(ctx, ids)
	if err != nil {
		return nil, err
	}
	for id, path := range paths {
		// A null value clears a previous badge. Omitted IDs stay unchanged.
		out[id] = lookupPlayback(client, path, byPath)
	}
	return out, nil
}

func lookupPlayback(client *jellyfin.Client, path string, byPath map[string]jellyfin.ItemPlayback) *domain.VideoPlayback {
	st, ok := client.LookupPlayback(path, byPath)
	if !ok || (!st.Played && !st.InProgress && st.PositionTicks <= 0) {
		return nil
	}
	return &domain.VideoPlayback{
		Played:     st.Played,
		InProgress: !st.Played && (st.InProgress || st.PositionTicks > 0),
	}
}
