package app

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"subtitle-ui/backend/internal/config"
	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/secretcrypt"
	"subtitle-ui/backend/internal/subtitle"
	"subtitle-ui/backend/internal/testdb"
)

func configMediaRoots(t *testing.T) (movieRoot, tvRoot string) {
	t.Helper()
	base := t.TempDir()
	movieRoot = filepath.Join(base, "movies")
	tvRoot = filepath.Join(base, "tv")
	if err := os.MkdirAll(movieRoot, 0o755); err != nil {
		t.Fatalf("mkdir movie root: %v", err)
	}
	if err := os.MkdirAll(tvRoot, 0o755); err != nil {
		t.Fatalf("mkdir tv root: %v", err)
	}
	return movieRoot, tvRoot
}

func newConfigService(t *testing.T, cfg config.Config) *Service {
	t.Helper()
	if cfg.MovieMediaRoot == "" || cfg.TVMediaRoot == "" {
		cfg.MovieMediaRoot, cfg.TVMediaRoot = configMediaRoots(t)
	}
	if cfg.DatabaseURL == "" {
		cfg.DatabaseURL = testdb.DSN(t)
	}
	svc, err := NewService(cfg)
	if err != nil {
		t.Fatalf("new service: %v", err)
	}
	return svc
}

func TestScanConfigDefaultsAndUpdate(t *testing.T) {
	svc := newConfigService(t, config.Config{
		ScanAutoEnabled: true,
		ScanInterval:    time.Hour,
	})
	defer func() {
		_ = svc.Close()
	}()

	cfg, err := svc.GetScanConfig()
	if err != nil {
		t.Fatalf("get scan config: %v", err)
	}
	if !cfg.Enabled {
		t.Fatalf("expected scan enabled by default")
	}
	if cfg.Interval != "1h" {
		t.Fatalf("unexpected interval: %q", cfg.Interval)
	}

	saved, err := svc.UpdateScanConfig(domain.ScanConfigUpdate{Enabled: false, Interval: "30m"})
	if err != nil {
		t.Fatalf("update scan: %v", err)
	}
	if saved.Enabled || saved.Interval != "30m" {
		t.Fatalf("unexpected saved config: %+v", saved)
	}

	saved, err = svc.UpdateScanConfig(domain.ScanConfigUpdate{Enabled: true, Interval: "90m"})
	if err != nil {
		t.Fatalf("update scan 90m: %v", err)
	}
	if !saved.Enabled || saved.Interval != "90m" {
		t.Fatalf("expected 90m, got %+v", saved)
	}

	_, err = svc.UpdateScanConfig(domain.ScanConfigUpdate{Enabled: true, Interval: "nope"})
	if err == nil || !errors.Is(err, ErrBadRequest) {
		t.Fatalf("expected invalid interval, got %v", err)
	}
	_, err = svc.UpdateScanConfig(domain.ScanConfigUpdate{Enabled: true, Interval: "30s"})
	if err == nil || !errors.Is(err, ErrBadRequest) {
		t.Fatalf("expected interval below min, got %v", err)
	}
	_, err = svc.UpdateScanConfig(domain.ScanConfigUpdate{Enabled: true, Interval: ""})
	if err == nil || !errors.Is(err, ErrBadRequest) {
		t.Fatalf("expected required interval, got %v", err)
	}

	again, err := svc.GetScanConfig()
	if err != nil {
		t.Fatalf("get after rejected updates: %v", err)
	}
	if !again.Enabled || again.Interval != "90m" {
		t.Fatalf("rejected updates must not persist, got %+v", again)
	}
}

func TestMCPConfigDefaultsAndUpdate(t *testing.T) {
	svc := newConfigService(t, config.Config{
		MCPEnabled: false,
	})
	defer func() {
		_ = svc.Close()
	}()

	cfg, err := svc.GetMCPConfig()
	if err != nil {
		t.Fatalf("get mcp config: %v", err)
	}
	if cfg.Enabled {
		t.Fatalf("expected mcp disabled by default")
	}
	if cfg.Endpoint != "/mcp" {
		t.Fatalf("unexpected endpoint: %q", cfg.Endpoint)
	}
	if svc.MCPEnabled() {
		t.Fatalf("MCPEnabled should be false")
	}

	saved, err := svc.UpdateMCPConfig(domain.MCPConfigUpdate{Enabled: true})
	if err != nil {
		t.Fatalf("update mcp: %v", err)
	}
	if !saved.Enabled || !svc.MCPEnabled() {
		t.Fatalf("expected enabled after update: %+v", saved)
	}

	saved, err = svc.UpdateMCPConfig(domain.MCPConfigUpdate{Enabled: false})
	if err != nil {
		t.Fatalf("disable mcp: %v", err)
	}
	if saved.Enabled || svc.MCPEnabled() {
		t.Fatalf("expected disabled after update")
	}
}

func TestSubHDConfigDefaultsAndUpdate(t *testing.T) {
	svc := newConfigService(t, config.Config{
		SubHDEnabled:  true,
		SubHDBaseURL:  "https://subhd.tv",
		SubHDProxyURL: "",
	})
	defer func() {
		_ = svc.Close()
	}()

	cfg, err := svc.GetSubHDConfig()
	if err != nil {
		t.Fatalf("get default subhd config: %v", err)
	}
	if !cfg.Enabled {
		t.Fatalf("expected subhd enabled by default")
	}
	if cfg.BaseURL != "https://subhd.tv" {
		t.Fatalf("unexpected base url: %q", cfg.BaseURL)
	}
	if cfg.Proxy != "" {
		t.Fatalf("expected empty proxy, got %q", cfg.Proxy)
	}
	if cfg.Parse == nil {
		t.Fatal("expected parse telemetry on GET")
	}

	saved, err := svc.UpdateSubHDConfig(domain.SubHDConfigUpdate{
		Enabled: false,
		BaseURL: "https://subhd.me",
		Proxy:   "socks5://127.0.0.1:1080",
	})
	if err != nil {
		t.Fatalf("update subhd config: %v", err)
	}
	if saved.Enabled || saved.BaseURL != "https://subhd.me" || saved.Proxy != "socks5://127.0.0.1:1080" {
		t.Fatalf("unexpected saved config: %+v", saved)
	}
	if svc.SubHDEnabled() {
		t.Fatalf("expected client disabled after update")
	}

	_, err = svc.UpdateSubHDConfig(domain.SubHDConfigUpdate{
		Enabled: true,
		BaseURL: "ftp://bad.example",
		Proxy:   "",
	})
	if !errors.Is(err, ErrBadRequest) {
		t.Fatalf("expected bad request for invalid base url, got %v", err)
	}

	after, err := svc.GetSubHDConfig()
	if err != nil {
		t.Fatalf("get after invalid update: %v", err)
	}
	if after.Enabled || after.BaseURL != "https://subhd.me" {
		t.Fatalf("invalid update should not overwrite config: %+v", after)
	}
}

func TestSonarrConfigDefaultsAndUpdate(t *testing.T) {
	svc := newConfigService(t, config.Config{
		SonarrEnabled: true,
		SonarrURL:     "http://127.0.0.1:8989",
		SonarrAPIKey:  "env-key",
	})
	defer func() {
		_ = svc.Close()
	}()

	cfg, err := svc.GetSonarrConfig()
	if err != nil {
		t.Fatalf("get default sonarr config: %v", err)
	}
	if !cfg.Enabled {
		t.Fatalf("expected sonarr enabled from env")
	}
	if cfg.URL != "http://127.0.0.1:8989" {
		t.Fatalf("unexpected url: %q", cfg.URL)
	}
	if cfg.APIKey != "" || !cfg.APIKeySet {
		t.Fatalf("api key must be redacted on GET, got key=%q set=%v", cfg.APIKey, cfg.APIKeySet)
	}
	if !svc.sonarrClient().Enabled() {
		t.Fatalf("expected client enabled from env")
	}

	saved, err := svc.UpdateSonarrConfig(domain.SonarrConfigUpdate{
		Enabled: true,
		URL:     "http://sonarr.local:8989/",
		APIKey:  "runtime-key",
	})
	if err != nil {
		t.Fatalf("update sonarr config: %v", err)
	}
	if !saved.Enabled || saved.URL != "http://sonarr.local:8989" || saved.APIKey != "" || !saved.APIKeySet {
		t.Fatalf("unexpected saved config: %+v", saved)
	}
	if !svc.sonarrClient().Enabled() {
		t.Fatalf("expected client enabled after update")
	}

	_, err = svc.UpdateSonarrConfig(domain.SonarrConfigUpdate{
		Enabled: true,
		URL:     "ftp://bad.example",
		APIKey:  "x",
	})
	if !errors.Is(err, ErrBadRequest) {
		t.Fatalf("expected bad request for invalid url, got %v", err)
	}

	// Empty api key preserves the stored key.
	kept, err := svc.UpdateSonarrConfig(domain.SonarrConfigUpdate{
		Enabled: true,
		URL:     "http://sonarr.local:8989",
		APIKey:  "",
	})
	if err != nil {
		t.Fatalf("update with empty api key should keep existing: %v", err)
	}
	if !kept.Enabled || !kept.APIKeySet || kept.APIKey != "" {
		t.Fatalf("expected key preserved (redacted): %+v", kept)
	}
	resolved, err := svc.resolveSonarrConfig()
	if err != nil || resolved.APIKey != "runtime-key" {
		t.Fatalf("stored key should remain runtime-key, got %+v err=%v", resolved, err)
	}

	disabled, err := svc.UpdateSonarrConfig(domain.SonarrConfigUpdate{
		Enabled: false,
		URL:     "http://sonarr.local:8989",
		APIKey:  "runtime-key",
	})
	if err != nil {
		t.Fatalf("disable sonarr: %v", err)
	}
	if disabled.Enabled {
		t.Fatalf("expected disabled config: %+v", disabled)
	}
	if svc.sonarrClient().Enabled() {
		t.Fatalf("expected client disabled after update")
	}

	after, err := svc.GetSonarrConfig()
	if err != nil {
		t.Fatalf("get after disable: %v", err)
	}
	if after.Enabled || after.URL != "http://sonarr.local:8989" || after.APIKey != "" || !after.APIKeySet {
		t.Fatalf("unexpected config after disable: %+v", after)
	}
}

func TestJellyfinConfigDefaultsAndUpdate(t *testing.T) {
	svc := newConfigService(t, config.Config{
		JellyfinEnabled: true,
		JellyfinURL:     "http://127.0.0.1:8096",
		JellyfinAPIKey:  "env-key",
		JellyfinPathMap: "/host/movies:/data/movies",
	})
	defer func() {
		_ = svc.Close()
	}()

	cfg, err := svc.GetJellyfinConfig()
	if err != nil {
		t.Fatalf("get default jellyfin config: %v", err)
	}
	if !cfg.Enabled {
		t.Fatalf("expected jellyfin enabled from env")
	}
	if cfg.URL != "http://127.0.0.1:8096" {
		t.Fatalf("unexpected url: %q", cfg.URL)
	}
	if cfg.APIKey != "" || !cfg.APIKeySet {
		t.Fatalf("api key must be redacted on GET, got key=%q set=%v", cfg.APIKey, cfg.APIKeySet)
	}
	if cfg.PathMap != "/host/movies:/data/movies" {
		t.Fatalf("unexpected path map: %q", cfg.PathMap)
	}
	if !svc.jellyfinClient().Enabled() {
		t.Fatalf("expected client enabled from env")
	}

	saved, err := svc.UpdateJellyfinConfig(domain.JellyfinConfigUpdate{
		Enabled: true,
		URL:     "http://jellyfin.local:8096/",
		APIKey:  "runtime-key",
		PathMap: "/a:/b,/c:/d",
	})
	if err != nil {
		t.Fatalf("update jellyfin config: %v", err)
	}
	if !saved.Enabled || saved.URL != "http://jellyfin.local:8096" || saved.APIKey != "" || !saved.APIKeySet {
		t.Fatalf("unexpected saved config: %+v", saved)
	}
	if saved.PathMap != "/a:/b,/c:/d" {
		t.Fatalf("unexpected path map: %q", saved.PathMap)
	}
	if !svc.jellyfinClient().Enabled() {
		t.Fatalf("expected client enabled after update")
	}

	_, err = svc.UpdateJellyfinConfig(domain.JellyfinConfigUpdate{
		Enabled: true,
		URL:     "ftp://bad.example",
		APIKey:  "x",
	})
	if !errors.Is(err, ErrBadRequest) {
		t.Fatalf("expected bad request for invalid url, got %v", err)
	}

	// Empty api key preserves the stored key.
	kept, err := svc.UpdateJellyfinConfig(domain.JellyfinConfigUpdate{
		Enabled: true,
		URL:     "http://jellyfin.local:8096",
		APIKey:  "",
		PathMap: "/a:/b,/c:/d",
	})
	if err != nil {
		t.Fatalf("update with empty api key should keep existing: %v", err)
	}
	if !kept.Enabled || !kept.APIKeySet || kept.APIKey != "" {
		t.Fatalf("expected key preserved (redacted): %+v", kept)
	}
	resolved, err := svc.resolveJellyfinConfig()
	if err != nil || resolved.APIKey != "runtime-key" {
		t.Fatalf("stored key should remain runtime-key, got %+v err=%v", resolved, err)
	}

	_, err = svc.UpdateJellyfinConfig(domain.JellyfinConfigUpdate{
		Enabled: true,
		URL:     "http://jellyfin.local:8096",
		APIKey:  "k",
		PathMap: "nocolon",
	})
	if !errors.Is(err, ErrBadRequest) {
		t.Fatalf("expected bad request for invalid path map, got %v", err)
	}

	disabled, err := svc.UpdateJellyfinConfig(domain.JellyfinConfigUpdate{
		Enabled: false,
		URL:     "http://jellyfin.local:8096",
		APIKey:  "runtime-key",
		PathMap: "/a:/b",
	})
	if err != nil {
		t.Fatalf("disable jellyfin: %v", err)
	}
	if disabled.Enabled {
		t.Fatalf("expected disabled config: %+v", disabled)
	}
	if svc.jellyfinClient().Enabled() {
		t.Fatalf("expected client disabled after update")
	}

	after, err := svc.GetJellyfinConfig()
	if err != nil {
		t.Fatalf("get after disable: %v", err)
	}
	if after.Enabled || after.URL != "http://jellyfin.local:8096" || after.APIKey != "" || !after.APIKeySet || after.PathMap != "/a:/b" {
		t.Fatalf("unexpected config after disable: %+v", after)
	}
}

func TestSubtitleConversionConfigDefaultsAndRejectsInvalidTemplate(t *testing.T) {
	svc := newConfigService(t, config.Config{})
	defer func() {
		_ = svc.Close()
	}()

	cfg, err := svc.GetSubtitleConversionConfig()
	if err != nil {
		t.Fatalf("get default conversion config: %v", err)
	}
	if cfg.ASSTemplate != subtitle.DefaultASSTemplate {
		t.Fatalf("expected default ass template")
	}
	if cfg.SourceEncodingDefault != subtitle.DefaultSourceEncoding {
		t.Fatalf("expected default source encoding, got %q", cfg.SourceEncodingDefault)
	}

	customTemplate := strings.Replace(subtitle.DefaultASSTemplate, "Style: Default,Arial,48", "Style: Default,Verdana,46", 1)
	saved, err := svc.UpdateSubtitleConversionConfig(domain.SubtitleConversionConfigUpdate{
		ASSTemplate:           customTemplate,
		SourceEncodingDefault: "gb18030",
	})
	if err != nil {
		t.Fatalf("save conversion config: %v", err)
	}
	if saved.SourceEncodingDefault != "gb18030" {
		t.Fatalf("expected normalized source encoding, got %q", saved.SourceEncodingDefault)
	}

	_, err = svc.UpdateSubtitleConversionConfig(domain.SubtitleConversionConfigUpdate{
		ASSTemplate:           strings.Replace(customTemplate, subtitle.ASSTemplateDialoguesPlaceholder, "", 1),
		SourceEncodingDefault: "utf-8",
	})
	if !errors.Is(err, ErrBadRequest) {
		t.Fatalf("expected bad request for invalid template, got %v", err)
	}

	after, err := svc.GetSubtitleConversionConfig()
	if err != nil {
		t.Fatalf("get conversion config after invalid update: %v", err)
	}
	if after.ASSTemplate != strings.TrimSpace(customTemplate) || after.SourceEncodingDefault != "gb18030" {
		t.Fatalf("invalid update should not overwrite config")
	}
}

func TestJellyfinInvalidPathMapDoesNotBlockService(t *testing.T) {
	movieRoot, tvRoot := configMediaRoots(t)
	dsn := testdb.DSN(t)

	disabled, err := NewService(config.Config{
		MovieMediaRoot:  movieRoot,
		TVMediaRoot:     tvRoot,
		DatabaseURL:     dsn,
		JellyfinEnabled: false,
		JellyfinPathMap: "nocolon",
	})
	if err != nil {
		t.Fatalf("disabled service with invalid env path map should start: %v", err)
	}
	defer func() {
		_ = disabled.Close()
	}()
	if disabled.jellyfinClient().Enabled() {
		t.Fatal("expected jellyfin disabled")
	}

	enabledEnv, err := NewService(config.Config{
		MovieMediaRoot:  movieRoot,
		TVMediaRoot:     tvRoot,
		DatabaseURL:     testdb.DSN(t),
		JellyfinEnabled: true,
		JellyfinURL:     "http://127.0.0.1:8096",
		JellyfinAPIKey:  "env-key",
		JellyfinPathMap: "nocolon",
	})
	if err != nil {
		t.Fatalf("enabled service with invalid env path map should start: %v", err)
	}
	defer func() {
		_ = enabledEnv.Close()
	}()
	if !enabledEnv.jellyfinClient().Enabled() {
		t.Fatal("expected jellyfin to stay enabled without path maps")
	}

	if _, err := disabled.UpdateJellyfinConfig(domain.JellyfinConfigUpdate{
		Enabled: false,
		URL:     "http://127.0.0.1:8096",
		APIKey:  "kept-key",
		PathMap: "nocolon",
	}); err != nil {
		t.Fatalf("disable with dirty path map should succeed: %v", err)
	}
	if _, err := disabled.UpdateJellyfinConfig(domain.JellyfinConfigUpdate{
		Enabled: true,
		URL:     "http://127.0.0.1:8096",
		APIKey:  "kept-key",
		PathMap: "nocolon",
	}); !errors.Is(err, ErrBadRequest) {
		t.Fatalf("enable with invalid path map should fail, got %v", err)
	}

	if err := disabled.store.SetAppSettings(map[string]string{
		settingJellyfinEnabled: "true",
		settingJellyfinURL:     "http://127.0.0.1:8096",
		settingJellyfinAPIKey:  "stored-key",
		settingJellyfinPathMap: "nocolon",
	}, time.Now().UTC()); err != nil {
		t.Fatalf("persist dirty path map: %v", err)
	}
	if err := disabled.Close(); err != nil {
		t.Fatalf("close before reopen: %v", err)
	}

	reopened, err := NewService(config.Config{
		MovieMediaRoot: movieRoot,
		TVMediaRoot:    tvRoot,
		DatabaseURL:    dsn,
	})
	if err != nil {
		t.Fatalf("historical dirty path map should not block startup: %v", err)
	}
	defer func() {
		_ = reopened.Close()
	}()
	cfg, err := reopened.GetJellyfinConfig()
	if err != nil {
		t.Fatalf("get jellyfin config after dirty reopen: %v", err)
	}
	if cfg.PathMap != "nocolon" {
		t.Fatalf("expected dirty path map to remain visible, got %q", cfg.PathMap)
	}
	if !reopened.jellyfinClient().Enabled() {
		t.Fatal("expected stored enabled flag to apply with empty maps")
	}
}

func TestProviderAPIKeyDecryptFailurePreservesCiphertext(t *testing.T) {
	tests := []struct {
		name              string
		save              func(svc *Service, enabled bool, apiKey string) error
		status            func(svc *Service) (enabled bool, keySet bool, err error)
		raw               func(svc *Service) string
		resolveKey        func(svc *Service) (string, error)
		rejectEmptyEnable bool
	}{
		{
			name: "jellyfin",
			save: func(svc *Service, enabled bool, apiKey string) error {
				_, err := svc.UpdateJellyfinConfig(domain.JellyfinConfigUpdate{
					Enabled: enabled,
					URL:     "http://jellyfin.local:8096",
					APIKey:  apiKey,
				})
				return err
			},
			status: func(svc *Service) (bool, bool, error) {
				got, err := svc.GetJellyfinConfig()
				if err != nil {
					return false, false, err
				}
				return got.Enabled, got.APIKeySet, nil
			},
			raw: func(svc *Service) string { return svc.rawAppSetting(settingJellyfinAPIKey) },
			resolveKey: func(svc *Service) (string, error) {
				got, err := svc.resolveJellyfinConfig()
				return got.APIKey, err
			},
			rejectEmptyEnable: true,
		},
		{
			name: "sonarr",
			save: func(svc *Service, enabled bool, apiKey string) error {
				_, err := svc.UpdateSonarrConfig(domain.SonarrConfigUpdate{
					Enabled: enabled,
					URL:     "http://sonarr.local:8989",
					APIKey:  apiKey,
				})
				return err
			},
			status: func(svc *Service) (bool, bool, error) {
				got, err := svc.GetSonarrConfig()
				if err != nil {
					return false, false, err
				}
				return got.Enabled, got.APIKeySet, nil
			},
			raw: func(svc *Service) string { return svc.rawAppSetting(settingSonarrAPIKey) },
			resolveKey: func(svc *Service) (string, error) {
				got, err := svc.resolveSonarrConfig()
				return got.APIKey, err
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			svc := newConfigService(t, config.Config{AdminToken: "token-a"})
			defer func() { _ = svc.Close() }()

			if err := tt.save(svc, true, "runtime-key"); err != nil {
				t.Fatalf("save: %v", err)
			}

			svc.cfg.AdminToken = "token-b"
			enabled, keySet, err := tt.status(svc)
			if err != nil {
				t.Fatalf("get after rotate: %v", err)
			}
			if enabled {
				t.Fatal("unreadable key must not keep integration enabled")
			}
			if !keySet {
				t.Fatal("ciphertext must still report apiKeySet")
			}

			if err := tt.save(svc, false, ""); err != nil {
				t.Fatalf("save after decrypt failure: %v", err)
			}
			if !secretcrypt.IsEncrypted(tt.raw(svc)) {
				t.Fatalf("empty save must not wipe ciphertext, got %q", tt.raw(svc))
			}

			if tt.rejectEmptyEnable {
				if err := tt.save(svc, true, ""); !errors.Is(err, ErrBadRequest) {
					t.Fatalf("enable without usable key should fail, got %v", err)
				}
				if !secretcrypt.IsEncrypted(tt.raw(svc)) {
					t.Fatal("failed enable must not wipe ciphertext")
				}
			}

			svc.cfg.AdminToken = "token-a"
			key, err := tt.resolveKey(svc)
			if err != nil || key != "runtime-key" {
				t.Fatalf("original key should still decrypt, got %q err=%v", key, err)
			}
		})
	}
}

func TestAssrtConfigDefaultsAndUpdate(t *testing.T) {
	svc := newConfigService(t, config.Config{
		AssrtEnabled: true,
		AssrtToken:   "env-token",
		AssrtBaseURL: "https://api.assrt.net",
	})
	defer func() {
		_ = svc.Close()
	}()

	cfg, err := svc.GetAssrtConfig()
	if err != nil {
		t.Fatalf("get default assrt config: %v", err)
	}
	if !cfg.Enabled || cfg.BaseURL != "https://api.assrt.net" || cfg.DefaultBaseURL != "https://api.assrt.net" {
		t.Fatalf("unexpected default config: %+v", cfg)
	}
	if cfg.Token != "" || !cfg.TokenSet {
		t.Fatalf("token must be redacted on GET: %+v", cfg)
	}
	src, ok := svc.providers.Get("assrt")
	if !ok || !src.Enabled() {
		t.Fatalf("expected assrt provider enabled from env")
	}

	saved, err := svc.UpdateAssrtConfig(domain.AssrtConfigUpdate{
		Enabled: true,
		Token:   "runtime-token",
		BaseURL: "https://api.example.com/",
		Proxy:   "socks5://127.0.0.1:1080",
	})
	if err != nil {
		t.Fatalf("update assrt config: %v", err)
	}
	if !saved.Enabled || saved.Token != "" || !saved.TokenSet || saved.BaseURL != "https://api.example.com" || saved.Proxy != "socks5://127.0.0.1:1080" {
		t.Fatalf("unexpected saved config: %+v", saved)
	}
	raw := svc.rawAppSetting(settingAssrtToken)
	if raw == "" || strings.Contains(raw, "runtime-token") {
		t.Fatalf("stored assrt token should be encrypted, got %q", raw)
	}

	// Empty token keeps the previously stored token.
	kept, err := svc.UpdateAssrtConfig(domain.AssrtConfigUpdate{
		Enabled: true,
		Token:   "",
		BaseURL: "https://api.example.com",
		Proxy:   "",
	})
	if err != nil {
		t.Fatalf("update keeping token: %v", err)
	}
	if !kept.Enabled || !kept.TokenSet {
		t.Fatalf("expected token kept: %+v", kept)
	}
	if !secretcrypt.IsEncrypted(svc.rawAppSetting(settingAssrtToken)) {
		t.Fatalf("token should remain encrypted, got %q", svc.rawAppSetting(settingAssrtToken))
	}
	resolved, err := svc.resolveAssrtConfig()
	if err != nil {
		t.Fatalf("resolve assrt config: %v", err)
	}
	if resolved.Token != "runtime-token" {
		t.Fatalf("stored token should be preserved when empty, got %q", resolved.Token)
	}

	if _, err := svc.UpdateAssrtConfig(domain.AssrtConfigUpdate{Enabled: true, BaseURL: "ftp://bad.example"}); !errors.Is(err, ErrBadRequest) {
		t.Fatalf("expected bad request for invalid base url, got %v", err)
	}
	after, err := svc.GetAssrtConfig()
	if err != nil {
		t.Fatalf("get after invalid update: %v", err)
	}
	if !after.Enabled || after.BaseURL != "https://api.example.com" || after.Proxy != "" {
		t.Fatalf("invalid update should not overwrite config: %+v", after)
	}

	// Test connection uses the quota endpoint.
	quotaSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/user/quota" || r.Header.Get("Authorization") != "Bearer probe-token" {
			t.Fatalf("unexpected quota request path=%q auth=%q", r.URL.Path, r.Header.Get("Authorization"))
		}
		_, _ = w.Write([]byte(`{"status":0,"user":{"quota":18}}`))
	}))
	defer quotaSrv.Close()
	res, err := svc.TestAssrtConfig(t.Context(), domain.AssrtConfigUpdate{BaseURL: quotaSrv.URL, Token: "probe-token"})
	if err != nil {
		t.Fatalf("test assrt config: %v", err)
	}
	if !res.OK || !strings.Contains(res.Message, "quota=18") {
		t.Fatalf("unexpected test result: %+v", res)
	}
}

func TestAssrtConfigRequiresTokenWhenEnabled(t *testing.T) {
	svc := newConfigService(t, config.Config{})
	defer func() {
		_ = svc.Close()
	}()
	if _, err := svc.UpdateAssrtConfig(domain.AssrtConfigUpdate{Enabled: true, BaseURL: "https://api.assrt.net"}); !errors.Is(err, ErrBadRequest) {
		t.Fatalf("expected bad request without token, got %v", err)
	}
	cfg, err := svc.GetAssrtConfig()
	if err != nil {
		t.Fatalf("get config: %v", err)
	}
	if cfg.Enabled || cfg.TokenSet {
		t.Fatalf("expected disabled config without token: %+v", cfg)
	}
}
