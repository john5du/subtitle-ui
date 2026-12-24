// Package assrt implements the ASSRT (assrt.net) subtitle provider using its
// official JSON API (https://assrt.net/api/doc).
package assrt

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"subtitle-ui/backend/internal/provider"
	"subtitle-ui/backend/internal/provider/httpx"
)

const (
	defaultBaseURL     = "https://api.assrt.net"
	siteBaseURL        = "https://assrt.net"
	defaultUserAgent   = "subtitle-ui/assrt"
	searchPageSize     = 15
	maxSubtitleBytes   = 64 << 20
	maxAPIResponseSize = 4 << 20
)

// Options configures the ASSRT client.
type Options struct {
	Enabled     bool
	Token       string
	BaseURL     string
	UserAgent   string
	MinInterval time.Duration
	// ProxyURL optional outbound proxy, e.g. socks5://127.0.0.1:1080.
	ProxyURL string
	// HTTPClient optional custom client (tests). When set, ProxyURL is ignored.
	HTTPClient *http.Client
}

// Compile-time capability checks.
var (
	_ provider.Source           = (*Client)(nil)
	_ provider.SeasonPackSource = (*Client)(nil)
)

// Client talks to the ASSRT JSON API.
type Client struct {
	enabled   bool
	token     string
	baseURL   string
	userAgent string
	client    *http.Client
	limiter   *httpx.Limiter
}

// New creates an ASSRT client. When disabled or missing a token, methods
// return provider.ErrDisabled.
func New(opts Options) *Client {
	base := strings.TrimRight(strings.TrimSpace(opts.BaseURL), "/")
	if base == "" {
		base = defaultBaseURL
	}
	ua := strings.TrimSpace(opts.UserAgent)
	if ua == "" {
		ua = defaultUserAgent
	}
	hc := opts.HTTPClient
	if hc == nil {
		hc = &http.Client{Timeout: 60 * time.Second}
		if transport, err := httpx.BuildTransport(opts.ProxyURL); err == nil && transport != nil {
			hc.Transport = transport
		}
	}
	return &Client{
		enabled:   opts.Enabled,
		token:     strings.TrimSpace(opts.Token),
		baseURL:   base,
		userAgent: ua,
		client:    hc,
		limiter:   httpx.NewLimiterWithProvider(provider.IDAssrt, opts.MinInterval),
	}
}

// NormalizeBaseURL validates and normalizes an ASSRT API base URL.
func NormalizeBaseURL(raw string) (string, error) {
	return httpx.NormalizeBaseURL(raw)
}

// NormalizeProxyURL validates an optional outbound proxy URL.
func NormalizeProxyURL(raw string) (string, error) {
	return httpx.NormalizeProxyURL(raw)
}

// ID implements provider.Source.
func (c *Client) ID() string {
	return provider.IDAssrt
}

// Name implements provider.Source.
func (c *Client) Name() string {
	return "ASSRT"
}

// Enabled reports whether the provider is on and has a token.
func (c *Client) Enabled() bool {
	return c != nil && c.enabled && strings.TrimSpace(c.token) != ""
}

func (c *Client) requireEnabled() error {
	if !c.Enabled() {
		return provider.ErrDisabled
	}
	return nil
}

// PageURL returns the human-facing ASSRT subtitle detail page URL for sid.
func (c *Client) PageURL(sid string) string {
	sid = strings.TrimSpace(sid)
	id, err := strconv.ParseInt(sid, 10, 64)
	if err != nil || id <= 0 {
		return ""
	}
	return fmt.Sprintf("%s/xml/sub/%d/%d.xml", siteBaseURL, id/1000, id)
}

// apiEnvelope is the common status wrapper returned by the ASSRT API.
type apiEnvelope struct {
	Status  int    `json:"status"`
	ErrMsg  string `json:"errmsg"`
	Error   string `json:"error"`
	Message string `json:"message"`
}

func (e apiEnvelope) errorMessage() string {
	for _, v := range []string{e.ErrMsg, e.Error, e.Message} {
		if msg := strings.TrimSpace(v); msg != "" {
			return msg
		}
	}
	if e.Status != 0 {
		return fmt.Sprintf("status %d", e.Status)
	}
	return ""
}

// mapAPIError converts ASSRT status codes / HTTP status into shared errors.
func mapAPIError(status int, msg string) error {
	msg = strings.TrimSpace(msg)
	if status == http.StatusTooManyRequests {
		return &provider.MessageError{Category: provider.ErrRateLimited, Message: "ASSRT API 配额已用尽或请求过于频繁，请稍后重试"}
	}
	if status == http.StatusUnauthorized || status == http.StatusForbidden {
		return &provider.MessageError{Category: provider.ErrUnauthorized, Message: "ASSRT Token 无效或已重置，请到 设置 → ASSRT 更新 Token"}
	}
	switch status {
	case 20001, 1:
		return &provider.MessageError{Category: provider.ErrUnauthorized, Message: "ASSRT Token 无效或已重置，请到 设置 → ASSRT 更新 Token"}
	case 101:
		return &provider.MessageError{Category: provider.ErrEmptyQuery, Message: "ASSRT 搜索关键词至少需要 3 个字符"}
	case 20900:
		return &provider.MessageError{Category: provider.ErrNotFound, Message: "ASSRT 字幕不存在或已被删除"}
	case 30900:
		return &provider.MessageError{Category: provider.ErrRateLimited, Message: "ASSRT API 配额已用尽或请求过于频繁，请稍后重试"}
	case 20000:
		return &provider.MessageError{Category: provider.ErrProvider, Message: "ASSRT 请求缺少必要参数"}
	}
	if msg != "" {
		if status != 0 {
			return fmt.Errorf("%w: assrt status %d: %s", provider.ErrProvider, status, msg)
		}
		return fmt.Errorf("%w: %s", provider.ErrProvider, msg)
	}
	return fmt.Errorf("%w: assrt status %d", provider.ErrProvider, status)
}

func (c *Client) setCommonHeaders(req *http.Request) {
	req.Header.Set("User-Agent", c.userAgent)
	req.Header.Set("Accept", "application/json")
	if strings.TrimSpace(c.token) != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
}

// apiGet performs an authenticated API request and decodes the JSON envelope.
func (c *Client) apiGet(ctx context.Context, endpoint string, params url.Values, out any) error {
	if err := c.requireEnabled(); err != nil {
		return err
	}
	c.limiter.Wait()
	reqURL := c.baseURL + endpoint
	if len(params) > 0 {
		reqURL += "?" + params.Encode()
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
	if err != nil {
		return fmt.Errorf("%w: assrt request: %v", provider.ErrProvider, err)
	}
	c.setCommonHeaders(req)
	res, err := c.client.Do(req)
	if err != nil {
		return fmt.Errorf("%w: assrt request: %v", provider.ErrProvider, err)
	}
	defer res.Body.Close()
	data, err := io.ReadAll(io.LimitReader(res.Body, maxAPIResponseSize))
	if err != nil {
		return fmt.Errorf("%w: assrt read: %v", provider.ErrProvider, err)
	}

	var env apiEnvelope
	_ = json.Unmarshal(data, &env)
	if res.StatusCode < 200 || res.StatusCode >= 300 || env.Status != 0 {
		status := env.Status
		if status == 0 {
			status = res.StatusCode
		}
		msg := env.errorMessage()
		if status == 30900 || res.StatusCode == http.StatusTooManyRequests {
			c.limiter.MarkRateLimited()
		}
		if msg == "" && res.StatusCode >= 400 {
			msg = fmt.Sprintf("http %d", res.StatusCode)
		}
		return mapAPIError(status, msg)
	}
	if err := json.Unmarshal(data, out); err != nil {
		return fmt.Errorf("%w: assrt decode: %v", provider.ErrProvider, err)
	}
	c.limiter.MarkSuccess()
	return nil
}
