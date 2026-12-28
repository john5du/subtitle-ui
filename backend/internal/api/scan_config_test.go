package api

import (
	"net/http"
	"testing"
	"time"

	"subtitle-ui/backend/internal/config"
)

func TestScanConfigGetPut(t *testing.T) {
	server, svc := newConfigTestServer(t, config.Config{ScanAutoEnabled: true, ScanInterval: time.Hour})
	cfg := requestConfig(t, server, http.MethodGet, "scan", "", http.StatusOK)
	if cfg["enabled"] != true || cfg["interval"] != "1h" {
		t.Fatalf("unexpected cfg: %+v", cfg)
	}

	requestConfig(t, server, http.MethodPut, "scan", `{"enabled":false,"interval":"15m"}`, http.StatusOK)
	got, err := svc.GetScanConfig()
	if err != nil {
		t.Fatal(err)
	}
	if got.Enabled || got.Interval != "15m" {
		t.Fatalf("expected disabled 15m, got %+v", got)
	}
}
