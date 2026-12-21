package app

import (
	"context"
	"errors"
	"fmt"
	"log"
	"path"
	"path/filepath"
	"strings"

	"subtitle-ui/backend/internal/archive"
	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/provider"
	"subtitle-ui/backend/internal/subtitle"
)

// SubtitlePackPrepareOptions downloads a provider pack and proposes episode mappings.
type SubtitlePackPrepareOptions struct {
	ProviderID string
	SID        string
	VideoIDs   []string
	// Season scopes matching to one season and fills episode-only names (01.srt → S{season}E01).
	// Zero or negative means no default season (strict SxxExx only for episode-only fallbacks).
	Season             int
	LanguagePreference string
	FormatPreference   string
	SkipExisting       bool
	Label              string
}

// SubtitlePackSuggestedMapping is one auto-mapped pack entry → episode.
type SubtitlePackSuggestedMapping struct {
	VideoID      string `json:"videoId"`
	ArchiveEntry string `json:"archiveEntry"`
	Label        string `json:"label,omitempty"`
	Skipped      bool   `json:"skipped,omitempty"`
	Reason       string `json:"reason,omitempty"`
}

// SubtitlePackPrepareResult is returned after downloading a season pack once.
type SubtitlePackPrepareResult struct {
	Provider          string                         `json:"provider,omitempty"`
	CacheToken        string                         `json:"cacheToken"`
	SID               string                         `json:"sid"`
	FileName          string                         `json:"fileName"`
	Entries           []archive.Entry                `json:"entries"`
	SuggestedMappings []SubtitlePackSuggestedMapping `json:"suggestedMappings"`
	Notices           []string                       `json:"notices,omitempty"`
}

// SubtitlePackInstallOptions installs pack entries from a prepare cache token.
type SubtitlePackInstallOptions struct {
	ProviderID string
	CacheToken string
	Mappings   []ArchiveBatchMapping
}

// SubtitlePackInstallResult is per-item install outcome.
type SubtitlePackInstallResult struct {
	Results []ArchiveBatchItemResult `json:"results"`
}

// Legacy SubHD names retained for existing REST/MCP callers.
type (
	SubHDSeasonPrepareOptions   = SubtitlePackPrepareOptions
	SubHDSeasonSuggestedMapping = SubtitlePackSuggestedMapping
	SubHDSeasonPrepareResult    = SubtitlePackPrepareResult
	SubHDSeasonInstallOptions   = SubtitlePackInstallOptions
	SubHDSeasonInstallResult    = SubtitlePackInstallResult
)

// PrepareSubtitlePack downloads sid once from a provider, caches the payload,
// lists subtitle entries, and suggests episode mappings.
func (s *Service) PrepareSubtitlePack(ctx context.Context, opts SubtitlePackPrepareOptions) (SubtitlePackPrepareResult, error) {
	providerID := provider.NormalizeID(opts.ProviderID)
	if providerID == "" {
		return SubtitlePackPrepareResult{}, fmt.Errorf("%w: missing provider id", ErrBadRequest)
	}
	src, err := s.resolveEnabledSubtitleProvider(providerID)
	if err != nil {
		return SubtitlePackPrepareResult{}, err
	}
	sid := strings.TrimSpace(opts.SID)
	if sid == "" {
		return SubtitlePackPrepareResult{}, fmt.Errorf("%w: missing sid", ErrBadRequest)
	}
	if len(opts.VideoIDs) == 0 {
		return SubtitlePackPrepareResult{}, fmt.Errorf("%w: empty videoIds", ErrBadRequest)
	}

	videos := make([]domain.Video, 0, len(opts.VideoIDs))
	for _, id := range opts.VideoIDs {
		id = strings.TrimSpace(id)
		if id == "" {
			continue
		}
		video, err := s.GetVideo(id)
		if err != nil {
			if errors.Is(err, ErrNotFound) {
				return SubtitlePackPrepareResult{}, fmt.Errorf("%w: video %s", ErrNotFound, id)
			}
			return SubtitlePackPrepareResult{}, err
		}
		videos = append(videos, video)
	}
	if len(videos) == 0 {
		return SubtitlePackPrepareResult{}, fmt.Errorf("%w: empty videoIds", ErrBadRequest)
	}

	dl, err := src.Download(ctx, sid)
	if err != nil {
		s.recordOpCtx(ctx, "download", videos[0].ID, "", "", "error", err.Error())
		return SubtitlePackPrepareResult{}, mapProviderError(err)
	}

	fileName := dl.FileName
	if fileName == "" {
		fileName = "pack.bin"
	}

	var entries []archive.Entry
	if archive.IsArchive(dl.Data, fileName) {
		entries, err = archive.ListSubtitleEntries(dl.Data, fileName)
		if err != nil {
			log.Printf("pack prepare failed provider=%s id=%s reason=list_entries fileName=%q bytes=%d err=%v",
				providerID, sid, fileName, len(dl.Data), err)
			return SubtitlePackPrepareResult{}, mapArchiveError(err)
		}
	} else if archive.IsAllowedSubtitleExt(strings.ToLower(path.Ext(fileName))) {
		entries = []archive.Entry{{
			Path:     fileName,
			FileName: path.Base(fileName),
			Size:     int64(len(dl.Data)),
		}}
	} else if archive.IsUnsupportedArchive(dl.Data, fileName) {
		log.Printf("pack prepare failed provider=%s id=%s reason=unsupported_archive fileName=%q bytes=%d",
			providerID, sid, fileName, len(dl.Data))
		return SubtitlePackPrepareResult{}, fmt.Errorf("%w: unsupported archive", ErrBadRequest)
	} else {
		log.Printf("pack prepare failed provider=%s id=%s reason=not_installable fileName=%q bytes=%d",
			providerID, sid, fileName, len(dl.Data))
		return SubtitlePackPrepareResult{}, fmt.Errorf("%w: not an installable subtitle pack", ErrInvalidFileType)
	}

	token, cacheErr := s.packCache.put(providerID, sid, fileName, strings.TrimSpace(dl.URL), dl.Data)
	if cacheErr != nil {
		log.Printf("pack prepare failed provider=%s id=%s reason=pack_cache fileName=%q bytes=%d err=%v",
			providerID, sid, fileName, len(dl.Data), cacheErr)
		return SubtitlePackPrepareResult{}, fmt.Errorf("%w: pack cache: %v", ErrBadRequest, cacheErr)
	}
	langPref := strings.TrimSpace(strings.ToLower(opts.LanguagePreference))
	if langPref == "" {
		// Prefer bilingual packs by default when present.
		langPref = "bilingual"
	}
	formatPref := strings.TrimSpace(strings.ToLower(opts.FormatPreference))
	if formatPref == "" {
		formatPref = "any"
	}
	// Empty label means per-entry inference (do not force "zh" over bilingual names).
	label := strings.TrimSpace(opts.Label)

	suggested, notices := suggestSeasonPackMappings(videos, entries, langPref, formatPref, label, opts.SkipExisting, opts.Season)
	return SubtitlePackPrepareResult{
		Provider:          providerID,
		CacheToken:        token,
		SID:               sid,
		FileName:          fileName,
		Entries:           entries,
		SuggestedMappings: suggested,
		Notices:           notices,
	}, nil
}

// InstallSubtitlePack installs mappings from a prepare cache token (no re-download).
func (s *Service) InstallSubtitlePack(ctx context.Context, opts SubtitlePackInstallOptions) (SubtitlePackInstallResult, error) {
	token := strings.TrimSpace(opts.CacheToken)
	if token == "" {
		return SubtitlePackInstallResult{}, fmt.Errorf("%w: missing cacheToken", ErrBadRequest)
	}
	if len(opts.Mappings) == 0 {
		return SubtitlePackInstallResult{}, fmt.Errorf("%w: empty mappings", ErrBadRequest)
	}
	cached, ok := s.packCache.get(token)
	if !ok {
		return SubtitlePackInstallResult{}, fmt.Errorf("%w: pack cache expired; prepare again", ErrBadRequest)
	}

	providerID := provider.NormalizeID(opts.ProviderID)
	cachedProvider := provider.NormalizeID(cached.Provider)
	if providerID == "" {
		providerID = cachedProvider
	}
	if cachedProvider != "" && providerID != "" && cachedProvider != providerID {
		return SubtitlePackInstallResult{}, fmt.Errorf("%w: pack belongs to provider %s", ErrBadRequest, cachedProvider)
	}
	if providerID == "" {
		providerID = provider.IDSubHD
	}

	payload := cached.Data
	fileName := cached.FileName
	sid := cached.SID
	downloadURL := strings.TrimSpace(cached.URL)

	var extracted map[string][]byte
	var err error
	if archive.IsArchive(payload, fileName) {
		extracted, err = archive.ExtractAllSubtitles(payload, fileName)
		if err != nil {
			return SubtitlePackInstallResult{}, mapArchiveError(err)
		}
	} else {
		// Single plain subtitle payload.
		extracted = map[string][]byte{fileName: payload}
	}

	pageURL := ""
	if src := s.subtitleProvider(providerID); src != nil {
		pageURL = src.PageURL(sid)
	}

	results := make([]ArchiveBatchItemResult, 0, len(opts.Mappings))
	for _, m := range opts.Mappings {
		item := ArchiveBatchItemResult{
			VideoID:      strings.TrimSpace(m.VideoID),
			ArchiveEntry: strings.TrimSpace(m.ArchiveEntry),
		}
		if item.VideoID == "" {
			item.Error = "missing videoId"
			results = append(results, item)
			continue
		}
		entryKey := item.ArchiveEntry
		if entryKey == "" {
			// Single-file pack: allow empty entry when only one payload key.
			if len(extracted) == 1 {
				for k := range extracted {
					entryKey = k
				}
			}
		}
		if entryKey == "" {
			item.Error = "missing archiveEntry"
			results = append(results, item)
			continue
		}
		data, found := lookupExtractedEntry(extracted, entryKey)
		if !found {
			item.Error = fmt.Sprintf("archive entry not found: %s", entryKey)
			results = append(results, item)
			continue
		}
		entryBase := path.Base(strings.ReplaceAll(entryKey, "\\", "/"))
		ext := strings.ToLower(filepath.Ext(entryBase))
		if !subtitle.IsValidExtension(ext) {
			item.Error = ErrInvalidFileType.Error()
			results = append(results, item)
			continue
		}

		label := strings.TrimSpace(m.Label)
		if label == "" {
			label = inferLabelFromName(entryBase)
		}
		resolved := &provider.ResolvedSubtitle{
			SID:      sid,
			FileName: entryBase,
			Ext:      ext,
			Data:     data,
			Source:   fileName,
			URL:      downloadURL,
		}
		sub, installErr := s.installResolvedSubtitle(ctx, providerID, pageURL, item.VideoID, sid, resolved, SubtitleInstallOptions{Label: label})
		if installErr != nil {
			item.Error = installErr.Error()
			results = append(results, item)
			continue
		}
		item.OK = true
		item.Subtitle = &sub
		item.ArchiveEntry = entryKey
		results = append(results, item)
	}
	return SubtitlePackInstallResult{Results: results}, nil
}

// PrepareSubHDSeasonPack is the legacy SubHD wrapper around PrepareSubtitlePack.
func (s *Service) PrepareSubHDSeasonPack(ctx context.Context, opts SubHDSeasonPrepareOptions) (SubHDSeasonPrepareResult, error) {
	opts.ProviderID = provider.IDSubHD
	return s.PrepareSubtitlePack(ctx, opts)
}

// InstallSubHDSeasonPack is the legacy SubHD wrapper around InstallSubtitlePack.
func (s *Service) InstallSubHDSeasonPack(ctx context.Context, opts SubHDSeasonInstallOptions) (SubHDSeasonInstallResult, error) {
	opts.ProviderID = provider.IDSubHD
	return s.InstallSubtitlePack(ctx, opts)
}

// installResolvedSubHD is kept for tests/callers that install an already-resolved SubHD subtitle.
func (s *Service) installResolvedSubHD(ctx context.Context, videoID string, sid string, resolved *provider.ResolvedSubtitle, opts SubHDInstallOptions) (domain.Subtitle, error) {
	pageURL := ""
	if client := s.subhdClient(); client != nil {
		pageURL = client.PageURL(sid)
	}
	return s.installResolvedSubtitle(ctx, provider.IDSubHD, pageURL, videoID, sid, resolved, opts)
}
