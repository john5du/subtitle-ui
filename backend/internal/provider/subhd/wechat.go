package subhd

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
)

// WechatOfficialAccount is the SubHD WeChat official account used for the
// download verification gate.
const WechatOfficialAccount = "火星研究社"

const wechatCodeTTLSeconds = 300

// WechatGateCode is a one-time number shown on SubHD's download page. The user
// sends it to the official account; SubHD then unlocks this session for 30 days.
type WechatGateCode struct {
	Code             string `json:"code"`
	ExpiresInSeconds int    `json:"expiresInSeconds"`
	Account          string `json:"account"`
	QRURL            string `json:"qrUrl,omitempty"`
}

// WechatGateStatus reports whether the current session passed the WeChat gate.
type WechatGateStatus struct {
	Verified bool `json:"verified"`
}

type wechatCodeResponse struct {
	Code    string `json:"code"`
	Msg     string `json:"msg"`
	Error   string `json:"error"`
	Message string `json:"message"`
}

type wechatStatusResponse struct {
	Verified bool   `json:"verified"`
	Msg      string `json:"msg"`
	Error    string `json:"error"`
	Message  string `json:"message"`
}

// BeginWechatVerification requests a fresh one-time code and records the
// session cookie (wxg) that ties the code to this client.
func (c *Client) BeginWechatVerification(ctx context.Context) (*WechatGateCode, error) {
	if err := c.requireEnabled(); err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.absURL("/api/wechat-gate/code"), bytes.NewReader([]byte("{}")))
	if err != nil {
		log.Printf("subhd wechat code request failed err=%v", err)
		return nil, wrapProvider(err)
	}
	c.setCommonHeaders(req, c.baseURL+"/")
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Origin", c.baseURL)
	req.Header.Set("Accept", "application/json")

	httpClient := c.sessionHTTPClient()
	defer c.persistCookies()
	res, err := httpClient.Do(req)
	if err != nil {
		log.Printf("subhd wechat code network failed err=%v", err)
		return nil, wrapProvider(err)
	}
	defer res.Body.Close()
	data, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		log.Printf("subhd wechat code read failed err=%v", err)
		return nil, wrapProvider(err)
	}
	var parsed wechatCodeResponse
	jsonErr := json.Unmarshal(data, &parsed)
	if res.StatusCode == http.StatusTooManyRequests {
		log.Printf("subhd wechat code rate limited http=%d bodySample=%q", res.StatusCode, truncateForLog(string(data), 160))
		return nil, ErrRateLimited
	}
	if res.StatusCode != http.StatusOK || jsonErr != nil || strings.TrimSpace(parsed.Code) == "" {
		msg := firstNonEmpty(parsed.Msg, parsed.Message, parsed.Error)
		if msg == "" {
			msg = truncateForLog(string(data), 160)
		}
		log.Printf("subhd wechat code failed http=%d jsonErr=%v msg=%q", res.StatusCode, jsonErr, msg)
		if msg != "" {
			return nil, fmt.Errorf("%w: %s", ErrProvider, msg)
		}
		return nil, fmt.Errorf("%w: wechat code request rejected", ErrProvider)
	}
	return &WechatGateCode{
		Code:             strings.TrimSpace(parsed.Code),
		ExpiresInSeconds: wechatCodeTTLSeconds,
		Account:          WechatOfficialAccount,
		QRURL:            c.absURL("/public/images/wechat-qr.jpg"),
	}, nil
}

// CheckWechatVerification polls whether the user has sent the code to the
// official account. The server keeps the verified state on the session cookie.
func (c *Client) CheckWechatVerification(ctx context.Context) (*WechatGateStatus, error) {
	if err := c.requireEnabled(); err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.absURL("/api/wechat-gate/status"), nil)
	if err != nil {
		log.Printf("subhd wechat status request failed err=%v", err)
		return nil, wrapProvider(err)
	}
	c.setCommonHeaders(req, c.baseURL+"/")
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Cache-Control", "no-store")
	req.Header.Set("Pragma", "no-cache")

	httpClient := c.sessionHTTPClient()
	defer c.persistCookies()
	res, err := httpClient.Do(req)
	if err != nil {
		log.Printf("subhd wechat status network failed err=%v", err)
		return nil, wrapProvider(err)
	}
	defer res.Body.Close()
	data, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		log.Printf("subhd wechat status read failed err=%v", err)
		return nil, wrapProvider(err)
	}
	if res.StatusCode == http.StatusTooManyRequests {
		log.Printf("subhd wechat status rate limited http=%d", res.StatusCode)
		return nil, ErrRateLimited
	}
	var parsed wechatStatusResponse
	jsonErr := json.Unmarshal(data, &parsed)
	if res.StatusCode != http.StatusOK || jsonErr != nil {
		msg := firstNonEmpty(parsed.Msg, parsed.Message, parsed.Error)
		log.Printf("subhd wechat status failed http=%d jsonErr=%v msg=%q bodySample=%q",
			res.StatusCode, jsonErr, msg, truncateForLog(string(data), 160))
		if msg != "" {
			return nil, fmt.Errorf("%w: %s", ErrProvider, msg)
		}
		return nil, fmt.Errorf("%w: wechat status request failed http %d", ErrProvider, res.StatusCode)
	}
	return &WechatGateStatus{Verified: parsed.Verified}, nil
}
