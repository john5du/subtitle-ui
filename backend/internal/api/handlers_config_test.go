package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"subtitle-ui/backend/internal/app"
	"subtitle-ui/backend/internal/config"
	"subtitle-ui/backend/internal/testdb"
)

func newConfigTestServer(t *testing.T, cfg config.Config) (*Server, *app.Service) {
	t.Helper()
	cfg.MovieMediaRoot = t.TempDir()
	cfg.TVMediaRoot = t.TempDir()
	cfg.DatabaseURL = testdb.DSN(t)
	cfg.AdminToken = "secret-token"
	svc, err := app.NewService(cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = svc.Close() })
	return NewServerWithConfig(svc, cfg), svc
}

func requestConfig(t *testing.T, server *Server, method, path, body string, want int) map[string]any {
	t.Helper()
	req := httptest.NewRequest(method, "/api/config/"+path, strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer secret-token")
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	server.Handler().ServeHTTP(rec, req)
	var payload map[string]any
	if rec.Code != want || json.Unmarshal(rec.Body.Bytes(), &payload) != nil || payload == nil {
		t.Fatalf("%s %s: got %d %s, want %d and a JSON object", method, path, rec.Code, rec.Body.String(), want)
	}
	return payload
}

func TestConfigRoutes(t *testing.T) {
	server, _ := newConfigTestServer(t, config.Config{})
	for path, field := range map[string]string{
		"subtitle-conversion": "assTemplate",
		"subhd":               "baseUrl",
		"assrt":               "tokenSet",
		"sonarr":              "apiKeySet",
		"jellyfin":            "pathMap",
		"mcp":                 "endpoint",
		"scan":                "interval",
	} {
		if _, ok := requestConfig(t, server, http.MethodGet, path, "", http.StatusOK)[field]; !ok {
			t.Errorf("GET %s: missing %s", path, field)
		}
		requestConfig(t, server, http.MethodPut, path, "{", http.StatusBadRequest)
		requestConfig(t, server, http.MethodPost, path, "{}", http.StatusMethodNotAllowed)
	}
	for _, name := range []string{"assrt", "jellyfin", "sonarr"} {
		path := name + "/test"
		requestConfig(t, server, http.MethodGet, path, "", http.StatusMethodNotAllowed)
		requestConfig(t, server, http.MethodPost, path, "{", http.StatusBadRequest)
		// A valid but empty draft must reach the corresponding provider's validation.
		result := requestConfig(t, server, http.MethodPost, path, "{}", http.StatusBadRequest)
		if msg, _ := result["error"].(string); !strings.Contains(msg, name) {
			t.Errorf("%s: unexpected validation error %v", path, result["error"])
		}
	}
}

func TestProviderConfigRoundTrip(t *testing.T) {
	server, _ := newConfigTestServer(t, config.Config{})
	for name, field := range map[string]string{"subhd": "baseUrl", "assrt": "baseUrl", "sonarr": "url", "jellyfin": "url"} {
		url := "https://" + name + ".example"
		body := fmt.Sprintf(`{"%s":%q,"enabled":false}`, field, url)
		saved := requestConfig(t, server, http.MethodPut, name, body, http.StatusOK)
		cfg := requestConfig(t, server, http.MethodGet, name, "", http.StatusOK)
		if saved[field] != url || cfg[field] != url {
			t.Errorf("%s: saved %v, read %v, want %s", name, saved[field], cfg[field], url)
		}
	}
}
