package api

import (
	"encoding/json"
	"net/http"
	"strings"

	"subtitle-ui/backend/internal/app"
	appdomain "subtitle-ui/backend/internal/domain"
)

type subtitleConvertRequest struct {
	TargetFormat   string `json:"targetFormat"`
	SourceEncoding string `json:"sourceEncoding"`
}

type subtitleTimingOffsetRequest struct {
	OffsetMS int `json:"offsetMs"`
}

func (s *Server) handleVideos(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	query := r.URL.Query().Get("q")
	mediaType := r.URL.Query().Get("mediaType")
	directory := r.URL.Query().Get("dir")
	page := parsePositiveIntOrDefault(r.URL.Query().Get("page"), 1)
	pageSize := parsePositiveIntOrDefault(r.URL.Query().Get("pageSize"), 30)
	sortBy := r.URL.Query().Get("sortBy")
	sortOrder := r.URL.Query().Get("sortOrder")
	var pageData appdomain.VideoPage
	var err error
	if seriesKey := r.URL.Query().Get("seriesKey"); seriesKey != "" {
		if mediaType != "" && mediaType != appdomain.MediaTypeTV {
			writeError(w, http.StatusBadRequest, "seriesKey requires TV media")
			return
		}
		pageData, err = s.service.ListSeriesVideosPage(query, directory, seriesKey, page, pageSize, sortBy, sortOrder)
	} else {
		pageData, err = s.service.ListVideosPage(query, mediaType, directory, page, pageSize, sortBy, sortOrder)
	}
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	s.attachVideoPosterURLs(r, pageData.Items)
	s.service.AttachJellyfinPlayback(r.Context(), pageData.Items)
	writeJSON(w, http.StatusOK, pageData)
}

func (s *Server) handleVideoRoute(w http.ResponseWriter, r *http.Request) {
	trimmed := strings.TrimPrefix(r.URL.Path, "/api/videos/")
	trimmed = strings.Trim(trimmed, "/")
	if trimmed == "" {
		writeError(w, http.StatusNotFound, "video route not found")
		return
	}

	segments := strings.Split(trimmed, "/")
	videoID := segments[0]

	switch {
	case len(segments) == 1 && r.Method == http.MethodGet:
		video, err := s.service.GetVideo(videoID)
		if err != nil {
			s.writeAppError(w, err)
			return
		}
		s.attachVideoPosterURL(r, &video)
		items := []appdomain.Video{video}
		s.service.AttachJellyfinPlayback(r.Context(), items)
		writeJSON(w, http.StatusOK, items[0])
		return

	case len(segments) == 2 && segments[1] == "poster" && r.Method == http.MethodGet:
		s.handleVideoPoster(w, r, videoID)
		return

	case len(segments) == 2 && segments[1] == "stream-ticket" && r.Method == http.MethodPost:
		s.handleStreamTicket(w, r, videoID)
		return

	case len(segments) == 2 && segments[1] == "stream" && (r.Method == http.MethodGet || r.Method == http.MethodHead):
		s.handleVideoStream(w, r, videoID)
		return

	case len(segments) == 3 && segments[1] == "hls" && segments[2] == "master" && (r.Method == http.MethodGet || r.Method == http.MethodHead):
		s.handleVideoHLSMaster(w, r, videoID)
		return

	case len(segments) == 3 && segments[1] == "hls" && segments[2] == "seg" && (r.Method == http.MethodGet || r.Method == http.MethodHead):
		s.handleVideoHLSSegment(w, r, videoID)
		return

	case len(segments) == 2 && segments[1] == "subtitles" && r.Method == http.MethodPost:
		s.handleUploadSubtitle(w, r, videoID)
		return

	case len(segments) == 3 && segments[1] == "subtitles" && segments[2] == "embedded" && r.Method == http.MethodGet:
		s.handleEmbeddedSubtitles(w, r, videoID)
		return

	case len(segments) == 4 && segments[1] == "subtitles" && segments[2] == "normalize" && segments[3] == "plan" && r.Method == http.MethodPost:
		s.handleVideoNormalizePlan(w, r, videoID)
		return

	case len(segments) == 4 && segments[1] == "subtitles" && segments[2] == "normalize" && segments[3] == "apply" && r.Method == http.MethodPost:
		s.handleVideoNormalizeApply(w, r, videoID)
		return

	case len(segments) == 5 && segments[1] == "subtitles" && segments[2] == "providers" && segments[4] == "search" && r.Method == http.MethodGet:
		s.handleSubtitleProviderSearch(w, r, segments[3], videoID)
		return

	case len(segments) == 5 && segments[1] == "subtitles" && segments[2] == "providers" && segments[4] == "season-packs" && r.Method == http.MethodGet:
		s.handleSubtitleProviderSeasonPacks(w, r, segments[3], videoID)
		return

	case len(segments) == 5 && segments[1] == "subtitles" && segments[2] == "providers" && segments[4] == "download" && r.Method == http.MethodPost:
		s.handleSubtitleProviderDownload(w, r, segments[3], videoID)
		return

	case len(segments) == 4 && segments[1] == "subtitles" && segments[3] == "content" && r.Method == http.MethodGet:
		s.handleSubtitleContent(w, r, videoID, segments[2])
		return

	case len(segments) == 4 && segments[1] == "subtitles" && segments[3] == "convert" && r.Method == http.MethodPost:
		s.handleConvertSubtitle(w, r, videoID, segments[2])
		return

	case len(segments) == 5 && segments[1] == "subtitles" && segments[3] == "timing" && segments[4] == "offset" && r.Method == http.MethodPost:
		s.handleOffsetSubtitleTiming(w, r, videoID, segments[2])
		return

	case len(segments) == 3 && segments[1] == "subtitles" && r.Method == http.MethodDelete:
		err := s.service.DeleteSubtitle(videoID, segments[2])
		if err != nil {
			s.writeAppError(w, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	default:
		writeError(w, http.StatusNotFound, "route not found")
		return
	}
}

func (s *Server) handleUploadSubtitle(w http.ResponseWriter, r *http.Request, videoID string) {
	if err := r.ParseMultipartForm(64 << 20); err != nil {
		writeError(w, http.StatusBadRequest, "invalid multipart body")
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		writeError(w, http.StatusBadRequest, "missing file field")
		return
	}
	defer file.Close()

	label := strings.TrimSpace(r.FormValue("label"))
	replaceID := strings.TrimSpace(r.FormValue("replaceId"))
	convertTo := strings.TrimSpace(r.FormValue("convertTo"))
	sourceEncoding := strings.TrimSpace(r.FormValue("sourceEncoding"))
	archiveEntry := strings.TrimSpace(r.FormValue("archiveEntry"))

	subtitle, err := s.service.UploadSubtitleWithOptions(videoID, file, header, label, replaceID, app.SubtitleUploadOptions{
		ConvertTo:      convertTo,
		SourceEncoding: sourceEncoding,
		ArchiveEntry:   archiveEntry,
	})
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, subtitle)
}

func (s *Server) handleConvertSubtitle(w http.ResponseWriter, r *http.Request, videoID string, subtitleID string) {
	req := subtitleConvertRequest{TargetFormat: "ass"}
	if r.Body != nil && r.ContentLength != 0 {
		defer r.Body.Close()
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeError(w, http.StatusBadRequest, "invalid json body")
			return
		}
	}
	if strings.TrimSpace(req.TargetFormat) == "" {
		req.TargetFormat = "ass"
	}
	if !strings.EqualFold(strings.TrimSpace(req.TargetFormat), "ass") {
		writeError(w, http.StatusBadRequest, "unsupported conversion target")
		return
	}

	subtitle, err := s.service.ConvertSubtitleToASS(videoID, subtitleID, app.SubtitleConvertOptions{
		SourceEncoding: strings.TrimSpace(req.SourceEncoding),
	})
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, subtitle)
}

func (s *Server) handleOffsetSubtitleTiming(w http.ResponseWriter, r *http.Request, videoID string, subtitleID string) {
	req := subtitleTimingOffsetRequest{}
	if r.Body != nil {
		defer r.Body.Close()
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json body")
		return
	}

	subtitle, err := s.service.OffsetSubtitleTiming(videoID, subtitleID, app.SubtitleTimingOffsetOptions{
		OffsetMS: req.OffsetMS,
	})
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, subtitle)
}

func (s *Server) handleEmbeddedSubtitles(w http.ResponseWriter, r *http.Request, videoID string) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	list, err := s.service.ListEmbeddedSubtitles(r.Context(), videoID)
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) handleVideoNormalizePlan(w http.ResponseWriter, r *http.Request, videoID string) {
	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	plan, err := s.service.PlanNormalizeVideoSubtitles(videoID)
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, plan)
}

func (s *Server) handleVideoNormalizeApply(w http.ResponseWriter, r *http.Request, videoID string) {
	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	var req struct {
		Items []appdomain.SubtitleNormalizeApplyItem `json:"items"`
	}
	if r.Body != nil {
		defer r.Body.Close()
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json body")
		return
	}
	if len(req.Items) == 0 {
		writeError(w, http.StatusBadRequest, "items required")
		return
	}
	result, err := s.service.ApplyNormalizeVideoSubtitles(videoID, req.Items)
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (s *Server) handleSubtitleContent(w http.ResponseWriter, _ *http.Request, videoID string, subtitleID string) {
	content, err := s.service.ReadSubtitleContent(videoID, subtitleID)
	if err != nil {
		s.writeAppError(w, err)
		return
	}

	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(content)
}

func (s *Server) handlePlayback(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	var req struct {
		VideoIDs []string `json:"videoIds"`
	}
	if !decodeJSONBody(w, r, &req) {
		return
	}
	if len(req.VideoIDs) == 0 || len(req.VideoIDs) > 200 {
		writeError(w, http.StatusBadRequest, "expected 1 to 200 videoIds")
		return
	}
	status, err := s.service.VideoPlayback(r.Context(), req.VideoIDs)
	if err != nil {
		s.writeAppError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, status)
}
