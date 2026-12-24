package assrt

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"subtitle-ui/backend/internal/provider"
)

func TestSearchMapsResultsAndPaging(t *testing.T) {
	var gotPath, gotAuth, gotQ, gotPos, gotCnt string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotPath = r.URL.Path
		gotAuth = r.Header.Get("Authorization")
		gotQ = r.URL.Query().Get("q")
		gotPos = r.URL.Query().Get("pos")
		gotCnt = r.URL.Query().Get("cnt")
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{
			"status":0,
			"sub":{"action":"search","keyword":"三体 S01","result":"succeed","subs":[
				{"id":602333,"native_name":"三体 第一季 / Three-Body","videoname":"Three.Body.S01E01.1080p","subtype":"Subrip(srt)","vote_score":5,"release_site":"人人影视","lang":{"desc":"简体 英语","langlist":{"langchs":true,"langeng":true}}},
				{"id":602334,"native_name":"三体 双语合集","videoname":"Three.Body.S01.Complete","subtype":"Advanced SubStation Alpha(ass)","lang":{"desc":"双语","langlist":{"langdou":true}}}
			]}}`))
	}))
	defer srv.Close()
	client := New(Options{Enabled: true, Token: "test-token", BaseURL: srv.URL, MinInterval: time.Millisecond, HTTPClient: srv.Client()})

	page, err := client.Search(context.Background(), "三体 S01", 2)
	if err != nil {
		t.Fatalf("search: %v", err)
	}
	if gotPath != "/v1/sub/search" || gotAuth != "Bearer test-token" {
		t.Fatalf("unexpected request path=%q auth=%q", gotPath, gotAuth)
	}
	if gotQ != "三体 S01" || gotPos != "15" || gotCnt != "15" {
		t.Fatalf("unexpected query q=%q pos=%q cnt=%q", gotQ, gotPos, gotCnt)
	}
	if page.Provider != provider.IDAssrt || page.Page != 2 || len(page.Items) != 2 {
		t.Fatalf("unexpected page: %+v", page)
	}
	first := page.Items[0]
	if first.SID != "602333" || first.Title != "三体 第一季 / Three-Body" || first.Version != "Three.Body.S01E01.1080p" {
		t.Fatalf("unexpected first item: %+v", first)
	}
	if first.PageURL != "https://assrt.net/xml/sub/602/602333.xml" {
		t.Fatalf("unexpected page url: %q", first.PageURL)
	}
	if first.Format != "SRT" || first.SourceTag != "人人影视" || !first.Installable {
		t.Fatalf("unexpected first metadata: %+v", first)
	}
	if strings.Join(first.Langs, ",") != "简体,英语" {
		t.Fatalf("unexpected langs: %+v", first.Langs)
	}
	if first.PackCandidate || first.FileCount != 0 {
		t.Fatalf("normal search should not mark packs: %+v", first)
	}
	second := page.Items[1]
	if second.Format != "ASS" || strings.Join(second.Langs, ",") != "双语" {
		t.Fatalf("unexpected second item: %+v", second)
	}
}

func TestSearchSeasonPacksMarksCandidates(t *testing.T) {
	var gotFileList, gotQ string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotFileList = r.URL.Query().Get("filelist")
		gotQ = r.URL.Query().Get("q")
		_, _ = w.Write([]byte(`{"status":0,"sub":{"subs":[
			{"id":700001,"native_name":"Pack","subtype":"Subrip(srt)","filelist":[{"f":"S01E01.srt","s":"1KB"},{"f":"S01E02.srt","s":"1KB"}]},
			{"id":700002,"native_name":"Single","subtype":"Subrip(srt)","filelist":[{"f":"S01E01.srt","s":"1KB"}]},
			{"id":700003,"native_name":"NoList","subtype":"Subrip(srt)"}
		]}}`))
	}))
	defer srv.Close()
	client := New(Options{Enabled: true, Token: "t", BaseURL: srv.URL, MinInterval: time.Millisecond, HTTPClient: srv.Client()})

	page, err := client.SearchSeasonPacks(context.Background(), "三体", 1, 1)
	if err != nil {
		t.Fatalf("season packs: %v", err)
	}
	if gotFileList != "1" || gotQ != "三体 S01" {
		t.Fatalf("unexpected query filelist=%q q=%q", gotFileList, gotQ)
	}
	if len(page.Items) != 3 {
		t.Fatalf("expected 3 items, got %d", len(page.Items))
	}
	if !page.Items[0].PackCandidate || page.Items[0].FileCount != 2 {
		t.Fatalf("expected multi-file candidate: %+v", page.Items[0])
	}
	if page.Items[1].PackCandidate || page.Items[1].FileCount != 1 {
		t.Fatalf("single file should not be pack candidate: %+v", page.Items[1])
	}
	if page.Items[2].FileCount != 0 {
		t.Fatalf("no filelist should have zero count: %+v", page.Items[2])
	}
	// Query with the season marker is not duplicated.
	if _, err := client.SearchSeasonPacks(context.Background(), "三体 S01", 1, 1); err != nil {
		t.Fatalf("season packs with marker: %v", err)
	}
	if gotQ != "三体 S01" {
		t.Fatalf("season marker duplicated: %q", gotQ)
	}
}

func TestSearchErrorMapping(t *testing.T) {
	cases := []struct {
		name       string
		httpStatus int
		body       string
		want       error
	}{
		{"invalid token", http.StatusBadRequest, `{"status":20001,"errmsg":"invalid token"}`, provider.ErrUnauthorized},
		{"keyword short", http.StatusOK, `{"status":101,"errmsg":"length of keyword must be longer than 3"}`, provider.ErrEmptyQuery},
		{"rate limited", http.StatusOK, `{"status":30900,"errmsg":"you are exceeding request limits"}`, provider.ErrRateLimited},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.WriteHeader(tc.httpStatus)
				_, _ = w.Write([]byte(tc.body))
			}))
			defer srv.Close()
			client := New(Options{Enabled: true, Token: "t", BaseURL: srv.URL, MinInterval: time.Millisecond, HTTPClient: srv.Client()})
			_, err := client.Search(context.Background(), "测试查询", 1)
			if !errors.Is(err, tc.want) {
				t.Fatalf("want %v, got %v", tc.want, err)
			}
		})
	}
}

func TestDownloadDetailAndRetryExpiredURL(t *testing.T) {
	detailCalls := 0
	fileCalls := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/v1/sub/detail":
			detailCalls++
			if r.URL.Query().Get("id") != "602333" {
				t.Fatalf("unexpected id: %q", r.URL.Query().Get("id"))
			}
			url := srvURL(r) + "/file/old.srt"
			if detailCalls > 1 {
				url = srvURL(r) + "/file/new.srt"
			}
			_, _ = w.Write([]byte(`{"status":0,"sub":{"subs":[{"id":602333,"filename":"movie.zh.srt","url":"` + url + `"}]}}`))
		case "/file/old.srt":
			fileCalls++
			w.WriteHeader(http.StatusForbidden)
		case "/file/new.srt":
			fileCalls++
			w.Header().Set("Content-Disposition", `attachment; filename="movie.zh.srt"`)
			_, _ = w.Write([]byte("1\n00:00:01,000 --> 00:00:02,000\n你好\n"))
		default:
			t.Fatalf("unexpected path: %s", r.URL.Path)
		}
	}))
	defer srv.Close()
	client := New(Options{Enabled: true, Token: "t", BaseURL: srv.URL, MinInterval: time.Millisecond, HTTPClient: srv.Client()})

	dl, err := client.Download(context.Background(), "602333")
	if err != nil {
		t.Fatalf("download: %v", err)
	}
	if detailCalls != 2 || fileCalls != 2 {
		t.Fatalf("expected retry after expired url, detail=%d file=%d", detailCalls, fileCalls)
	}
	if dl.SID != "602333" || dl.FileName != "movie.zh.srt" || !strings.Contains(dl.URL, "/file/new.srt") {
		t.Fatalf("unexpected downloaded file: %+v", dl)
	}
	if !strings.Contains(string(dl.Data), "你好") {
		t.Fatalf("unexpected data: %q", string(dl.Data))
	}
}

func TestDownloadFileListFallbackAndNotFound(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/v1/sub/detail":
			if r.URL.Query().Get("id") == "1" {
				_, _ = w.Write([]byte(`{"status":0,"sub":{"subs":[{"id":1,"filelist":[{"f":"a.srt","url":"` + srvURL(r) + `/file/a.srt"}]}]}}`))
				return
			}
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte(`{"status":20900,"errmsg":"subtitle not found"}`))
		case "/file/a.srt":
			_, _ = w.Write([]byte("srt"))
		}
	}))
	defer srv.Close()
	client := New(Options{Enabled: true, Token: "t", BaseURL: srv.URL, MinInterval: time.Millisecond, HTTPClient: srv.Client()})
	dl, err := client.Download(context.Background(), "1")
	if err != nil {
		t.Fatalf("download filelist fallback: %v", err)
	}
	if dl.FileName != "a.srt" || string(dl.Data) != "srt" {
		t.Fatalf("unexpected fallback download: %+v", dl)
	}
	if _, err := client.Download(context.Background(), "2"); !errors.Is(err, provider.ErrNotFound) {
		t.Fatalf("want not found, got %v", err)
	}
}

func TestQuotaAndDisabledAndPageURL(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/user/quota" {
			t.Fatalf("unexpected path %s", r.URL.Path)
		}
		_, _ = w.Write([]byte(`{"status":0,"user":{"quota":17}}`))
	}))
	defer srv.Close()
	client := New(Options{Enabled: true, Token: "t", BaseURL: srv.URL, MinInterval: time.Millisecond, HTTPClient: srv.Client()})
	quota, err := client.Quota(context.Background())
	if err != nil || quota != 17 {
		t.Fatalf("quota=%d err=%v", quota, err)
	}
	disabled := New(Options{Enabled: false, Token: "t", BaseURL: srv.URL, HTTPClient: srv.Client()})
	if _, err := disabled.Search(context.Background(), "query", 1); !errors.Is(err, provider.ErrDisabled) {
		t.Fatalf("want disabled, got %v", err)
	}
	noToken := New(Options{Enabled: true, BaseURL: srv.URL, HTTPClient: srv.Client()})
	if noToken.Enabled() {
		t.Fatalf("missing token must not be enabled")
	}
	if got := client.PageURL("602333"); got != "https://assrt.net/xml/sub/602/602333.xml" {
		t.Fatalf("page url: %q", got)
	}
	if got := client.PageURL("bad"); got != "" {
		t.Fatalf("invalid sid page url should be empty: %q", got)
	}
}

func srvURL(r *http.Request) string {
	scheme := "http"
	if r.TLS != nil {
		scheme = "https"
	}
	return scheme + "://" + r.Host
}
