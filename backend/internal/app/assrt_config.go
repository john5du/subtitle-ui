package app

import (
	"context"
	"fmt"
	"strings"
	"time"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/provider/assrt"
)

// GetAssrtConfig returns effective ASSRT settings (DB overrides env).
// The token is never returned in full; TokenSet reports whether one is stored.
func (s *Service) GetAssrtConfig() (domain.AssrtConfig, error) {
	cfg, err := s.resolveAssrtConfig()
	if err != nil {
		return domain.AssrtConfig{}, err
	}
	return redactAssrtConfig(cfg), nil
}

// UpdateAssrtConfig persists ASSRT settings and hot-reloads the client.
// Empty Token keeps the previously stored token.
func (s *Service) UpdateAssrtConfig(req domain.AssrtConfigUpdate) (domain.AssrtConfig, error) {
	baseURL := strings.TrimSpace(req.BaseURL)
	if baseURL == "" {
		baseURL = s.envAssrtBaseURL()
	}
	normalizedBase, err := assrt.NormalizeBaseURL(baseURL)
	if err != nil {
		return domain.AssrtConfig{}, fmt.Errorf("%w: %s", ErrBadRequest, err.Error())
	}
	normalizedProxy, err := assrt.NormalizeProxyURL(strings.TrimSpace(req.Proxy))
	if err != nil {
		return domain.AssrtConfig{}, fmt.Errorf("%w: %s", ErrBadRequest, err.Error())
	}

	existing, err := s.resolveAssrtConfig()
	if err != nil {
		return domain.AssrtConfig{}, err
	}
	storedToken, token, tokenSet, err := s.keepOrSealAPIKey(req.Token, existing.Token, s.rawAppSetting(settingAssrtToken))
	if err != nil {
		s.recordOp("config_assrt", systemOperationVideoID, "", "", "error", err.Error())
		return domain.AssrtConfig{}, err
	}
	if req.Enabled && token == "" {
		return domain.AssrtConfig{}, fmt.Errorf("%w: assrt token is required when enabled", ErrBadRequest)
	}

	enabledValue := storedEnabledFlag(req.Enabled)
	updatedAt, err := s.persistAppSettings("config_assrt", map[string]string{
		settingAssrtEnabled: enabledValue,
		settingAssrtToken:   storedToken,
		settingAssrtBaseURL: normalizedBase,
		settingAssrtProxy:   normalizedProxy,
	})
	if err != nil {
		return domain.AssrtConfig{}, err
	}

	effectiveEnabled := req.Enabled && token != "" && normalizedBase != ""
	s.rebuildAssrtClient(effectiveEnabled, token, normalizedBase, normalizedProxy)

	tokenState := "cleared"
	if tokenSet {
		tokenState = "set"
	}
	s.recordOp(
		"config_assrt",
		systemOperationVideoID,
		"",
		"",
		"ok",
		fmt.Sprintf("enabled=%s base_url=%s token=%s", enabledValue, normalizedBase, tokenState),
	)

	return redactAssrtConfig(domain.AssrtConfig{
		Enabled:        effectiveEnabled,
		Token:          token,
		TokenSet:       tokenSet,
		BaseURL:        normalizedBase,
		Proxy:          normalizedProxy,
		DefaultBaseURL: s.envAssrtBaseURL(),
		UpdatedAt:      updatedAt,
	}), nil
}

// TestAssrtConfig probes the ASSRT API quota endpoint with draft settings (does not save).
// Empty Token reuses the stored token so the settings UI can test without retyping.
func (s *Service) TestAssrtConfig(ctx context.Context, req domain.AssrtConfigUpdate) (domain.ConnectionTestResult, error) {
	baseURL := strings.TrimSpace(req.BaseURL)
	if baseURL == "" {
		baseURL = s.envAssrtBaseURL()
	}
	normalizedBase, err := assrt.NormalizeBaseURL(baseURL)
	if err != nil {
		return domain.ConnectionTestResult{}, fmt.Errorf("%w: %s", ErrBadRequest, err.Error())
	}
	normalizedProxy, err := assrt.NormalizeProxyURL(strings.TrimSpace(req.Proxy))
	if err != nil {
		return domain.ConnectionTestResult{}, fmt.Errorf("%w: %s", ErrBadRequest, err.Error())
	}
	token := strings.TrimSpace(req.Token)
	if token == "" {
		if existing, err := s.resolveAssrtConfig(); err == nil {
			token = strings.TrimSpace(existing.Token)
		}
	}
	if token == "" {
		return domain.ConnectionTestResult{}, fmt.Errorf("%w: assrt token is required", ErrBadRequest)
	}
	client := assrt.New(assrt.Options{
		Enabled:     true,
		Token:       token,
		BaseURL:     normalizedBase,
		ProxyURL:    normalizedProxy,
		MinInterval: 0,
	})
	quota, err := client.Quota(ctx)
	if err != nil {
		s.recordOp("config_assrt_test", systemOperationVideoID, normalizedBase, "", "error", err.Error())
		return domain.ConnectionTestResult{OK: false, Message: err.Error()}, nil
	}
	msg := fmt.Sprintf("ok; quota=%d", quota)
	s.recordOp("config_assrt_test", systemOperationVideoID, normalizedBase, "", "ok", msg)
	return domain.ConnectionTestResult{OK: true, Message: msg}, nil
}

func redactAssrtConfig(cfg domain.AssrtConfig) domain.AssrtConfig {
	if !cfg.TokenSet {
		cfg.TokenSet = strings.TrimSpace(cfg.Token) != ""
	}
	cfg.Token = ""
	return cfg
}

// applyStoredAssrtConfig reloads DB overrides onto the ASSRT client (startup).
func (s *Service) applyStoredAssrtConfig() error {
	cfg, err := s.resolveAssrtConfig()
	if err != nil {
		return err
	}
	s.rebuildAssrtClient(cfg.Enabled, cfg.Token, cfg.BaseURL, cfg.Proxy)
	return nil
}

func (s *Service) resolveAssrtConfig() (domain.AssrtConfig, error) {
	settings, err := s.store.GetAppSettings([]string{
		settingAssrtEnabled,
		settingAssrtToken,
		settingAssrtBaseURL,
		settingAssrtProxy,
	})
	if err != nil {
		return domain.AssrtConfig{}, err
	}

	enabled := s.cfg.AssrtEnabled
	baseURL := s.envAssrtBaseURL()
	token := strings.TrimSpace(s.cfg.AssrtToken)
	tokenSet := token != ""
	proxy := strings.TrimSpace(s.cfg.AssrtProxyURL)
	updatedAt := time.Time{}

	if setting, ok := settings[settingAssrtEnabled]; ok {
		enabled = parseStoredBool(setting.Value, enabled)
		updatedAt = setting.UpdatedAt
	}
	if setting, ok := settings[settingAssrtToken]; ok {
		opened := s.openSettingSecret(setting.Value)
		if opened.DecryptOK {
			token = opened.Plain
			tokenSet = opened.Plain != ""
		} else if opened.Set {
			token = ""
			tokenSet = true
		} else {
			token = ""
			tokenSet = false
		}
		if setting.UpdatedAt.After(updatedAt) {
			updatedAt = setting.UpdatedAt
		}
	}
	if setting, ok := settings[settingAssrtBaseURL]; ok {
		if trimmed := strings.TrimSpace(setting.Value); trimmed != "" {
			if normalized, err := assrt.NormalizeBaseURL(trimmed); err == nil {
				baseURL = normalized
			}
		}
		if setting.UpdatedAt.After(updatedAt) {
			updatedAt = setting.UpdatedAt
		}
	}
	if setting, ok := settings[settingAssrtProxy]; ok {
		if normalized, err := assrt.NormalizeProxyURL(setting.Value); err == nil {
			proxy = normalized
		}
		if setting.UpdatedAt.After(updatedAt) {
			updatedAt = setting.UpdatedAt
		}
	}

	effectiveEnabled := enabled && token != "" && baseURL != ""
	return domain.AssrtConfig{
		Enabled:        effectiveEnabled,
		Token:          token,
		TokenSet:       tokenSet,
		BaseURL:        baseURL,
		Proxy:          proxy,
		DefaultBaseURL: s.envAssrtBaseURL(),
		UpdatedAt:      updatedAt,
	}, nil
}

func (s *Service) envAssrtBaseURL() string {
	base := strings.TrimSpace(s.cfg.AssrtBaseURL)
	if base == "" {
		return defaultAssrtBaseURL
	}
	if normalized, err := assrt.NormalizeBaseURL(base); err == nil {
		return normalized
	}
	return strings.TrimRight(base, "/")
}

func (s *Service) rebuildAssrtClient(enabled bool, token, baseURL, proxy string) {
	client := assrt.New(assrt.Options{
		Enabled:     enabled,
		Token:       token,
		BaseURL:     baseURL,
		ProxyURL:    proxy,
		MinInterval: s.cfg.AssrtMinInterval,
	})
	s.providers.Register(client)
}
