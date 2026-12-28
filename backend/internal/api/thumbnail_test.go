package api

import (
	"bytes"
	"image"
	"image/jpeg"
	"image/png"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"strings"
	"testing"
)

func TestPosterThumbnailsAndCacheInvalidation(t *testing.T) {
	fixture := newPosterTestFixture(t)
	defer fixture.cleanup()
	server := fixture.server
	path, err := server.service.ResolveVideoPosterPath(fixture.movieID)
	if err != nil {
		t.Fatal(err)
	}
	writePoster := func(height int) {
		t.Helper()
		var data bytes.Buffer
		if err := png.Encode(&data, image.NewRGBA(image.Rect(0, 0, 800, height))); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, data.Bytes(), 0644); err != nil {
			t.Fatal(err)
		}
	}
	rescan := func() string {
		t.Helper()
		if status := server.service.RunScan(t.Context()); status.Error != "" {
			t.Fatal(status.Error)
		}
		v, err := server.service.GetVideo(fixture.movieID)
		if err != nil {
			t.Fatal(err)
		}
		server.attachVideoPosterURL(nil, &v)
		if !strings.Contains(v.PosterURL, "?v=") {
			t.Fatal("missing poster version")
		}
		return v.PosterURL
	}
	request := func(url, etag string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(http.MethodGet, url, nil)
		if etag != "" {
			r.Header.Set("If-None-Match", etag)
		}
		w := httptest.NewRecorder()
		server.Handler().ServeHTTP(w, r)
		return w
	}
	writePoster(1200)
	url := rescan()
	var prev string
	for _, width := range []int{320, 640} {
		src := url + "&w=" + strconv.Itoa(width)
		w := request(src, prev)
		cfg, err := jpeg.DecodeConfig(w.Body)
		if err != nil || w.Code != 200 || cfg.Width != width || cfg.Height != width*3/2 {
			t.Fatalf("size %d: %+v %v (%d)", width, cfg, err, w.Code)
		}
		if !strings.Contains(w.Header().Get("Cache-Control"), "immutable") {
			t.Fatal("versioned image must be immutable")
		}
		prev = w.Header().Get("ETag")
		if request(src, prev).Code != 304 {
			t.Fatal("expected thumbnail-specific 304")
		}
		if request(src, "").Code != 200 {
			t.Fatal("cached image unavailable")
		}
	}
	if server.thumbnails.images.Len() != 2 {
		t.Fatal("expected one cache entry per width")
	}
	if request(url+"&w=999", "").Code != 400 {
		t.Fatal("arbitrary widths must be rejected")
	}
	writePoster(800)
	oldURL := request(url+"&w=640", prev)
	if oldURL.Code != 200 || strings.Contains(oldURL.Header().Get("Cache-Control"), "immutable") {
		t.Fatalf("stale version: %d %v", oldURL.Code, oldURL.Header())
	}
	if newURL := rescan(); newURL == url {
		t.Fatalf("poster version unchanged: %s", newURL)
	}
}
