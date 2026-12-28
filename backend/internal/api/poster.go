package api

import (
	"bytes"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	appdomain "subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/scanner"
)

func (s *Server) attachVideoPosterURLs(r *http.Request, videos []appdomain.Video) {
	for i := range videos {
		s.attachVideoPosterURL(r, &videos[i])
	}
}

func (s *Server) attachVideoPosterURL(r *http.Request, video *appdomain.Video) {
	if video == nil || strings.TrimSpace(video.PosterPath) == "" {
		return
	}
	video.PosterURL = s.buildVideoPosterURL(r, video.ID, video.ScanFingerprint)
}

func (s *Server) attachTVSeriesPosterURLs(r *http.Request, rows []appdomain.TVSeriesSummary) {
	for i := range rows {
		if strings.TrimSpace(rows[i].PosterVideoID) == "" {
			continue
		}
		rows[i].PosterURL = s.buildVideoPosterURL(r, rows[i].PosterVideoID, rows[i].PosterFingerprint)
	}
}

func (s *Server) buildVideoPosterURL(r *http.Request, videoID, fingerprint string) string {
	pathValue := "/api/videos/" + url.PathEscape(videoID) + "/poster"
	if version := scanner.ScannedPosterVersion(fingerprint); version != "" {
		pathValue += "?v=" + version
	}
	base := s.requestBaseURL(r)
	if base == "" {
		return pathValue
	}
	return base + pathValue
}

func (s *Server) requestBaseURL(r *http.Request) string {
	if r == nil {
		return ""
	}

	scheme := "http"
	if r.TLS != nil {
		scheme = "https"
	}
	host := strings.TrimSpace(r.Host)
	if s.trustForwardedHeaders {
		if forwarded := strings.TrimSpace(r.Header.Get("X-Forwarded-Proto")); forwarded != "" {
			scheme = strings.TrimSpace(strings.Split(forwarded, ",")[0])
		}
		if forwardedHost := strings.TrimSpace(r.Header.Get("X-Forwarded-Host")); forwardedHost != "" {
			host = strings.TrimSpace(strings.Split(forwardedHost, ",")[0])
		}
	}
	if host == "" {
		return ""
	}

	return scheme + "://" + host
}

func headerMatchesETag(raw string, etag string) bool {
	if etag == "" {
		return false
	}
	for _, candidate := range strings.Split(raw, ",") {
		trimmed := strings.TrimSpace(candidate)
		if trimmed == "*" || trimmed == etag {
			return true
		}
	}
	return false
}

func (s *Server) handleVideoPoster(w http.ResponseWriter, r *http.Request, videoID string) {
	query := r.URL.Query()
	width := 0
	switch query.Get("w") {
	case "":
	case "320", "640":
		width, _ = strconv.Atoi(query.Get("w"))
	default:
		writeError(w, http.StatusBadRequest, "poster width must be 320 or 640")
		return
	}

	path, info, err := s.service.ResolveVideoPoster(videoID)
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	version := scanner.PosterFileVersion(path, info)
	key := version + "-" + strconv.Itoa(width)
	etag := `W/"` + key + `"`
	w.Header().Set("ETag", etag)
	w.Header().Set("Last-Modified", info.ModTime().UTC().Format(http.TimeFormat))
	if query.Get("v") == version {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		w.Header().Set("Cache-Control", "public, max-age=0, must-revalidate")
	}
	if headerMatchesETag(r.Header.Get("If-None-Match"), etag) {
		w.WriteHeader(http.StatusNotModified)
		return
	}

	if width > 0 {
		data, err := s.thumbnails.get(key, path, width)
		if err == nil {
			w.Header().Set("Content-Type", "image/jpeg")
			http.ServeContent(w, r, "poster.jpg", info.ModTime(), bytes.NewReader(data))
			return
		}
		// The original can still be displayable if decoding or resizing failed.
		w.Header().Set("Cache-Control", "no-store")
	}
	file, err := os.Open(path)
	if err != nil {
		w.Header().Set("Cache-Control", "no-store")
		writeError(w, http.StatusNotFound, "poster not found")
		return
	}
	defer file.Close()
	http.ServeContent(w, r, filepath.Base(path), info.ModTime(), file)
}
