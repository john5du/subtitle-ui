package app

import (
	"context"
	"encoding/json"
	"log"
	"time"

	"subtitle-ui/backend/internal/provider/subhd"
)

// BeginSubHDWechatVerification requests a one-time WeChat gate code from SubHD.
func (s *Service) BeginSubHDWechatVerification(ctx context.Context) (*subhd.WechatGateCode, error) {
	client := s.subhdClient()
	if client == nil || !client.Enabled() {
		return nil, ErrProviderDisabled
	}
	code, err := client.BeginWechatVerification(ctx)
	if err != nil {
		return nil, mapSubHDError(err)
	}
	return code, nil
}

// CheckSubHDWechatVerification polls whether the current SubHD session is verified.
func (s *Service) CheckSubHDWechatVerification(ctx context.Context) (*subhd.WechatGateStatus, error) {
	client := s.subhdClient()
	if client == nil || !client.Enabled() {
		return nil, ErrProviderDisabled
	}
	status, err := client.CheckWechatVerification(ctx)
	if err != nil {
		return nil, mapSubHDError(err)
	}
	return status, nil
}

func (s *Service) loadSubHDSessionCookies() []subhd.CookieRecord {
	if s == nil || s.store == nil {
		return nil
	}
	raw := s.rawAppSetting(settingSubHDCookies)
	if raw == "" {
		return nil
	}
	opened := s.openSettingSecret(raw)
	if !opened.DecryptOK || opened.Plain == "" {
		return nil
	}
	var cookies []subhd.CookieRecord
	if err := json.Unmarshal([]byte(opened.Plain), &cookies); err != nil {
		log.Printf("load subhd session cookies failed err=%v", err)
		return nil
	}
	return cookies
}

func (s *Service) saveSubHDSessionCookies(records []subhd.CookieRecord) {
	if s == nil || s.store == nil {
		return
	}
	raw, err := json.Marshal(records)
	if err != nil {
		log.Printf("save subhd session cookies marshal failed err=%v", err)
		return
	}
	sealed, err := s.sealSetting(string(raw))
	if err != nil {
		log.Printf("save subhd session cookies encrypt failed err=%v", err)
		return
	}
	if err := s.store.SetAppSettings(map[string]string{settingSubHDCookies: sealed}, time.Now().UTC()); err != nil {
		log.Printf("save subhd session cookies failed err=%v", err)
	}
}
