package api

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"subtitle-ui/backend/internal/app"
)

type subtitleProviderDownloadRequest struct {
	SID          string `json:"sid"`
	Label        string `json:"label"`
	ReplaceID    string `json:"replaceId"`
	ArchiveEntry string `json:"archiveEntry"`
}

type subtitleProviderSeasonPrepareRequest struct {
	SID                string   `json:"sid"`
	VideoIDs           []string `json:"videoIds"`
	Season             int      `json:"season"`
	LanguagePreference string   `json:"languagePreference"`
	FormatPreference   string   `json:"formatPreference"`
	SkipExisting       bool     `json:"skipExisting"`
	Label              string   `json:"label"`
}

type subtitleProviderSeasonInstallRequest struct {
	CacheToken string                    `json:"cacheToken"`
	Mappings   []app.ArchiveBatchMapping `json:"mappings"`
}

func (s *Server) handleSubtitleProviders(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": s.service.ListSubtitleProviders(),
	})
}

func (s *Server) handleSubtitleProviderRoute(w http.ResponseWriter, r *http.Request) {
	trimmed := strings.Trim(strings.TrimPrefix(r.URL.Path, "/api/subtitles/providers/"), "/")
	if trimmed == "" {
		writeError(w, http.StatusNotFound, "provider route not found")
		return
	}
	segments := strings.Split(trimmed, "/")
	providerID := segments[0]
	if len(segments) != 2 {
		writeError(w, http.StatusNotFound, "provider route not found")
		return
	}
	switch segments[1] {
	case "season-prepare":
		s.handleSubtitleProviderSeasonPrepare(w, r, providerID)
	case "season-install":
		s.handleSubtitleProviderSeasonInstall(w, r, providerID)
	default:
		writeError(w, http.StatusNotFound, "provider route not found")
	}
}

func (s *Server) handleSubtitleProviderSearch(w http.ResponseWriter, r *http.Request, providerID string, videoID string) {
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	page := parsePositiveIntOrDefault(r.URL.Query().Get("page"), 1)
	result, err := s.service.SearchSubtitleProvider(r.Context(), providerID, videoID, app.SubtitleSearchOptions{
		Query: query,
		Page:  page,
	})
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (s *Server) handleSubtitleProviderSeasonPacks(w http.ResponseWriter, r *http.Request, providerID string, videoID string) {
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	season := -1
	if raw := strings.TrimSpace(r.URL.Query().Get("season")); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil {
			season = n
		}
	}
	result, err := s.service.SearchSubtitleProviderSeasonPacks(r.Context(), providerID, videoID, app.SubHDSeasonPacksOptions{
		Query:  query,
		Season: season,
	})
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (s *Server) handleSubtitleProviderDownload(w http.ResponseWriter, r *http.Request, providerID string, videoID string) {
	var req subtitleProviderDownloadRequest
	if r.Body != nil {
		defer r.Body.Close()
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json body")
		return
	}
	subtitle, err := s.service.InstallFromSubtitleProvider(r.Context(), providerID, videoID, req.SID, app.SubtitleInstallOptions{
		Label:        strings.TrimSpace(req.Label),
		ReplaceID:    strings.TrimSpace(req.ReplaceID),
		ArchiveEntry: strings.TrimSpace(req.ArchiveEntry),
	})
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, subtitle)
}

func (s *Server) handleSubtitleProviderSeasonPrepare(w http.ResponseWriter, r *http.Request, providerID string) {
	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	var req subtitleProviderSeasonPrepareRequest
	if r.Body != nil {
		defer r.Body.Close()
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json body")
		return
	}
	result, err := s.service.PrepareSubtitlePack(r.Context(), app.SubtitlePackPrepareOptions{
		ProviderID:         providerID,
		SID:                strings.TrimSpace(req.SID),
		VideoIDs:           req.VideoIDs,
		Season:             req.Season,
		LanguagePreference: strings.TrimSpace(req.LanguagePreference),
		FormatPreference:   strings.TrimSpace(req.FormatPreference),
		SkipExisting:       req.SkipExisting,
		Label:              strings.TrimSpace(req.Label),
	})
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (s *Server) handleSubtitleProviderSeasonInstall(w http.ResponseWriter, r *http.Request, providerID string) {
	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	var req subtitleProviderSeasonInstallRequest
	if r.Body != nil {
		defer r.Body.Close()
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json body")
		return
	}
	result, err := s.service.InstallSubtitlePack(r.Context(), app.SubtitlePackInstallOptions{
		ProviderID: providerID,
		CacheToken: strings.TrimSpace(req.CacheToken),
		Mappings:   req.Mappings,
	})
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}
