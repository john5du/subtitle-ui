package api

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"subtitle-ui/backend/internal/config"
)

func TestMCPRequiresBearer(t *testing.T) {
	server, svc := newConfigTestServer(t, config.Config{MCPEnabled: true})
	if !svc.MCPEnabled() {
		t.Fatal("expected mcp enabled from bootstrap")
	}

	req := httptest.NewRequest(http.MethodPost, "/mcp", nil)
	rec := httptest.NewRecorder()
	server.Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("unauth status=%d body=%s", rec.Code, rec.Body.String())
	}

	req2 := httptest.NewRequest(http.MethodPost, "/mcp", nil)
	req2.Header.Set("Authorization", "Bearer secret-token")
	rec2 := httptest.NewRecorder()
	server.Handler().ServeHTTP(rec2, req2)
	if rec2.Code == http.StatusUnauthorized {
		t.Fatalf("authorized still unauthorized: %s", rec2.Body.String())
	}
	if rec2.Code == http.StatusServiceUnavailable {
		t.Fatalf("mcp should be enabled: %s", rec2.Body.String())
	}
}

func TestMCPDisabledReturns503(t *testing.T) {
	server, svc := newConfigTestServer(t, config.Config{})
	if svc.MCPEnabled() {
		t.Fatal("expected mcp disabled by default")
	}

	req := httptest.NewRequest(http.MethodPost, "/mcp", nil)
	req.Header.Set("Authorization", "Bearer secret-token")
	rec := httptest.NewRecorder()
	server.Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status=%d body=%s want 503", rec.Code, rec.Body.String())
	}
}

func TestMCPConfigGetPut(t *testing.T) {
	server, svc := newConfigTestServer(t, config.Config{})

	cfg := requestConfig(t, server, http.MethodGet, "mcp", "", http.StatusOK)
	if cfg["enabled"] != false || cfg["endpoint"] != "/mcp" {
		t.Fatalf("unexpected cfg: %+v", cfg)
	}
	requestConfig(t, server, http.MethodPut, "mcp", `{"enabled":true}`, http.StatusOK)
	if !svc.MCPEnabled() {
		t.Fatal("expected mcp enabled after PUT")
	}

	req := httptest.NewRequest(http.MethodPost, "/mcp", nil)
	req.Header.Set("Authorization", "Bearer secret-token")
	rec := httptest.NewRecorder()
	server.Handler().ServeHTTP(rec, req)
	if rec.Code == http.StatusServiceUnavailable {
		t.Fatalf("mcp still disabled after enable: %s", rec.Body.String())
	}
}
