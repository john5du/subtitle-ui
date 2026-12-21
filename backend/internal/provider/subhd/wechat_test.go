package subhd

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestDownloadGateErrors(t *testing.T) {
	cases := []struct {
		name     string
		status   int
		response map[string]any
		wantErr  error
	}{
		{
			name:   "wechat required",
			status: http.StatusForbidden,
			response: map[string]any{
				"success": false, "pass": false, "url": nil,
				"msg": "请先在公众号发送页面上的数字，再点击下载。", "wechatRequired": true,
			},
			wantErr: ErrWechatVerificationRequired,
		},
		{
			name:   "turnstile required",
			status: http.StatusForbidden,
			response: map[string]any{
				"success": false, "pass": false, "url": nil,
				"msg": "请先完成人机验证，再点击下载。", "turnstileRequired": true,
			},
			wantErr: ErrTurnstileRequired,
		},
		{
			name:   "daily limit",
			status: http.StatusOK,
			response: map[string]any{
				"success": false, "pass": false, "url": nil,
				"msg": "今日下载次数已达上限，请明天再来。", "dailyLimitReached": true,
			},
			wantErr: ErrDailyLimitReached,
		},
		{
			name:   "wechat message fallback without flag",
			status: http.StatusForbidden,
			response: map[string]any{
				"success": false, "pass": false, "url": nil,
				"msg": "请先在公众号发送页面上的数字，再点击下载。",
			},
			wantErr: ErrWechatVerificationRequired,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				switch r.URL.Path {
				case "/api/sub/prepare-download":
					_ = json.NewEncoder(w).Encode(map[string]any{"success": true, "url": "/down/x"})
				case "/down/x":
					http.SetCookie(w, &http.Cookie{Name: "down_x", Value: "1", Path: "/api/sub/down", MaxAge: 300})
					w.WriteHeader(http.StatusOK)
				case "/api/sub/down":
					w.WriteHeader(tc.status)
					_ = json.NewEncoder(w).Encode(tc.response)
				default:
					http.NotFound(w, r)
				}
			}))
			defer srv.Close()

			c := New(Options{Enabled: true, BaseURL: srv.URL, MinInterval: time.Millisecond, HTTPClient: srv.Client()})
			c.client = srv.Client()
			_, err := c.Download(context.Background(), "x")
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("want %v, got %v", tc.wantErr, err)
			}
		})
	}
}

func TestWechatVerificationPersistsSessionCookies(t *testing.T) {
	verified := false
	var mu sync.Mutex
	w := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/api/wechat-gate/code":
			if r.Method != http.MethodPost {
				t.Errorf("code method = %s", r.Method)
			}
			http.SetCookie(rw, &http.Cookie{
				Name: "wxg", Value: "wxg-token", Path: "/", MaxAge: 30 * 24 * 3600, HttpOnly: true,
			})
			_ = json.NewEncoder(rw).Encode(map[string]any{"code": "483920"})
		case "/api/wechat-gate/status":
			cookie, err := r.Cookie("wxg")
			if err != nil || cookie.Value != "wxg-token" {
				t.Errorf("status missing wxg cookie: err=%v cookie=%v", err, cookie)
				_ = json.NewEncoder(rw).Encode(map[string]any{"verified": false})
				return
			}
			mu.Lock()
			ok := verified
			mu.Unlock()
			if ok {
				http.SetCookie(rw, &http.Cookie{
					Name: "wxg_ok", Value: "1", Path: "/", MaxAge: 30 * 24 * 3600,
				})
			}
			_ = json.NewEncoder(rw).Encode(map[string]any{"verified": ok})
		case "/api/sub/prepare-download":
			_ = json.NewEncoder(rw).Encode(map[string]any{"success": true, "url": "/down/x"})
		case "/down/x":
			http.SetCookie(rw, &http.Cookie{Name: "down_x", Value: "session", Path: "/api/sub/down", MaxAge: 300})
			_, _ = rw.Write([]byte("<html></html>"))
		case "/api/sub/down":
			if cookie, err := r.Cookie("wxg"); err != nil || cookie.Value != "wxg-token" {
				rw.WriteHeader(http.StatusForbidden)
				_ = json.NewEncoder(rw).Encode(map[string]any{
					"success": false, "pass": false, "msg": "请先在公众号发送页面上的数字，再点击下载。", "wechatRequired": true,
				})
				return
			}
			if cookie, err := r.Cookie("wxg_ok"); err != nil || cookie.Value != "1" {
				t.Errorf("download missing wxg_ok cookie: err=%v cookie=%v", err, cookie)
			}
			_ = json.NewEncoder(rw).Encode(map[string]any{
				"success": true, "pass": true, "url": "http://" + r.Host + "/file.ass",
			})
		case "/file.ass":
			_, _ = rw.Write([]byte("[Script Info]\n"))
		default:
			http.NotFound(rw, r)
		}
	}))
	defer w.Close()

	var saved []CookieRecord
	var savedMu sync.Mutex
	c := New(Options{
		Enabled:     true,
		BaseURL:     w.URL,
		MinInterval: time.Millisecond,
		HTTPClient:  w.Client(),
		OnCookiesChanged: func(records []CookieRecord) {
			savedMu.Lock()
			saved = append([]CookieRecord(nil), records...)
			savedMu.Unlock()
		},
	})
	c.client = w.Client()

	code, err := c.BeginWechatVerification(context.Background())
	if err != nil {
		t.Fatalf("begin wechat verification: %v", err)
	}
	if code.Code != "483920" || code.ExpiresInSeconds != 300 || code.Account != WechatOfficialAccount {
		t.Fatalf("unexpected code payload: %+v", code)
	}
	if !strings.HasSuffix(code.QRURL, "/public/images/wechat-qr.jpg") {
		t.Fatalf("unexpected qr url: %q", code.QRURL)
	}
	firstStatus, err := c.CheckWechatVerification(context.Background())
	if err != nil || firstStatus.Verified {
		t.Fatalf("expected unverified, got status=%+v err=%v", firstStatus, err)
	}
	mu.Lock()
	verified = true
	mu.Unlock()
	secondStatus, err := c.CheckWechatVerification(context.Background())
	if err != nil || !secondStatus.Verified {
		t.Fatalf("expected verified, got status=%+v err=%v", secondStatus, err)
	}

	dl, err := c.Download(context.Background(), "x")
	if err != nil {
		t.Fatalf("download after verification: %v", err)
	}
	if !strings.Contains(string(dl.Data), "Script Info") {
		t.Fatalf("unexpected file: %q", dl.Data)
	}

	savedMu.Lock()
	gotSaved := append([]CookieRecord(nil), saved...)
	savedMu.Unlock()
	names := map[string]string{}
	for _, rec := range gotSaved {
		names[rec.Name] = rec.Value
	}
	if names["wxg"] != "wxg-token" || names["wxg_ok"] != "1" {
		t.Fatalf("expected persistent gate cookies saved, got %+v", gotSaved)
	}
	if _, ok := names["down_x"]; ok {
		t.Fatalf("short-lived down cookie should not be persisted: %+v", gotSaved)
	}

	// A fresh client restored from persisted cookies should keep the session
	// unlocked without asking for the code again.
	restored := New(Options{
		Enabled:     true,
		BaseURL:     w.URL,
		MinInterval: time.Millisecond,
		HTTPClient:  w.Client(),
		Cookies:     gotSaved,
	})
	restored.client = w.Client()
	if _, err := restored.Download(context.Background(), "x"); err != nil {
		t.Fatalf("restored client download: %v", err)
	}
}
