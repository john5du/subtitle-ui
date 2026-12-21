package subhd

import (
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"subtitle-ui/backend/internal/provider"
	"subtitle-ui/backend/internal/provider/httpx"
)

const defaultUserAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"

// Options configures the SubHD client.
type Options struct {
	Enabled     bool
	BaseURL     string
	UserAgent   string
	MinInterval time.Duration
	// ProxyURL optional outbound proxy, e.g. socks5://127.0.0.1:1080 or socks://host:port.
	ProxyURL string
	// HTTPClient optional custom client (tests). When set, ProxyURL is ignored.
	HTTPClient *http.Client
	// Cookies restores persistent SubHD session cookies (e.g. WeChat gate).
	Cookies []CookieRecord
	// OnCookiesChanged is called when persistent session cookies change.
	OnCookiesChanged func([]CookieRecord)
}

// Compile-time capability checks.
var (
	_ provider.Source          = (*Client)(nil)
	_ provider.TitlePackSource = (*Client)(nil)
)

// Client talks to SubHD (search HTML + download API).
type Client struct {
	enabled   bool
	baseURL   string
	userAgent string
	client    *http.Client
	limiter   *limiter

	jar              *sessionJar
	onCookiesChanged func([]CookieRecord)
	cookiePersistMu  sync.Mutex
	lastCookieJSON   string
	downloadMu       sync.Mutex

	parseSearches       atomic.Int64
	parseOK             atomic.Int64
	parseEmpty          atomic.Int64
	parseLayoutWarnings atomic.Int64
	parseCardWarnings   atomic.Int64
	parseLastWarning    atomic.Value
	parseLastWarningAt  atomic.Int64
}

// New creates a SubHD client. When disabled, methods return ErrDisabled.
func New(opts Options) *Client {
	base := strings.TrimRight(strings.TrimSpace(opts.BaseURL), "/")
	if base == "" {
		base = "https://subhd.tv"
	}
	ua := strings.TrimSpace(opts.UserAgent)
	if ua == "" {
		ua = defaultUserAgent
	}
	hc := opts.HTTPClient
	if hc == nil {
		hc = &http.Client{Timeout: 60 * time.Second}
		if transport, err := buildTransport(opts.ProxyURL); err == nil && transport != nil {
			hc.Transport = transport
		}
	}
	jar := newSessionJar()
	jar.load(opts.Cookies)
	return &Client{
		enabled:          opts.Enabled,
		baseURL:          base,
		userAgent:        ua,
		client:           hc,
		limiter:          newLimiter(opts.MinInterval),
		jar:              jar,
		onCookiesChanged: opts.OnCookiesChanged,
		lastCookieJSON:   cookieRecordsFingerprint(jar.snapshot(minPersistedCookieTTL)),
	}
}

// sessionHTTPClient returns a shallow copy of the base HTTP client that shares
// the persistent SubHD cookie jar. Copying keeps tests/options that swap
// c.client transport working while always routing requests through one jar.
func (c *Client) sessionHTTPClient() *http.Client {
	base := c.client
	if base == nil {
		base = &http.Client{Timeout: 60 * time.Second}
	}
	cp := *base
	cp.Jar = c.jar
	return &cp
}

// NormalizeBaseURL validates and normalizes a SubHD site base URL.
func NormalizeBaseURL(raw string) (string, error) {
	return httpx.NormalizeBaseURL(raw)
}

// NormalizeProxyURL validates an optional outbound proxy URL.
// Empty input returns ("", nil).
func NormalizeProxyURL(raw string) (string, error) {
	return httpx.NormalizeProxyURL(raw)
}

func buildTransport(proxyRaw string) (http.RoundTripper, error) {
	return httpx.BuildTransport(proxyRaw)
}

// ID implements provider.Source.
func (c *Client) ID() string {
	return provider.IDSubHD
}

// Name implements provider.Source.
func (c *Client) Name() string {
	return "SubHD"
}

// Enabled reports whether the provider is turned on.
func (c *Client) Enabled() bool {
	return c != nil && c.enabled
}

// ParseStats returns cumulative search HTML parse telemetry for this client.
func (c *Client) ParseStats() ParseStats {
	if c == nil {
		return ParseStats{}
	}
	stats := ParseStats{
		Searches:       c.parseSearches.Load(),
		ParseOK:        c.parseOK.Load(),
		EmptyResults:   c.parseEmpty.Load(),
		LayoutWarnings: c.parseLayoutWarnings.Load(),
		CardWarnings:   c.parseCardWarnings.Load(),
	}
	if warning, ok := c.parseLastWarning.Load().(string); ok {
		stats.LastWarning = warning
	}
	if at := c.parseLastWarningAt.Load(); at > 0 {
		t := time.Unix(0, at).UTC()
		stats.LastWarningAt = &t
	}
	return stats
}

// RestoreParseStats copies telemetry onto this client (used when rebuilding the HTTP client).
func (c *Client) RestoreParseStats(stats ParseStats) {
	if c == nil {
		return
	}
	c.parseSearches.Store(stats.Searches)
	c.parseOK.Store(stats.ParseOK)
	c.parseEmpty.Store(stats.EmptyResults)
	c.parseLayoutWarnings.Store(stats.LayoutWarnings)
	c.parseCardWarnings.Store(stats.CardWarnings)
	if stats.LastWarning != "" {
		c.parseLastWarning.Store(stats.LastWarning)
	}
	if stats.LastWarningAt != nil && !stats.LastWarningAt.IsZero() {
		c.parseLastWarningAt.Store(stats.LastWarningAt.UTC().UnixNano())
	}
}

func (c *Client) recordSearchParse(itemCount int, warning string) {
	if c == nil {
		return
	}
	c.parseSearches.Add(1)
	if warning != "" {
		c.parseLastWarning.Store(warning)
		c.parseLastWarningAt.Store(time.Now().UTC().UnixNano())
	}
	switch warning {
	case WarningHTMLLayout:
		c.parseLayoutWarnings.Add(1)
	case WarningCardsUnparsed:
		c.parseCardWarnings.Add(1)
	default:
		if itemCount == 0 {
			c.parseEmpty.Add(1)
		} else {
			c.parseOK.Add(1)
		}
	}
}

// PageURL returns the SubHD detail page URL for a subtitle sid.
func (c *Client) PageURL(sid string) string {
	sid = strings.TrimSpace(sid)
	if c == nil || sid == "" {
		return ""
	}
	return c.absURL("/a/" + sid)
}

func (c *Client) requireEnabled() error {
	if c == nil || !c.enabled {
		return ErrDisabled
	}
	return nil
}

func (c *Client) absURL(path string) string {
	if strings.HasPrefix(path, "http://") || strings.HasPrefix(path, "https://") {
		return path
	}
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	return c.baseURL + path
}

func (c *Client) setCommonHeaders(req *http.Request, referer string) {
	req.Header.Set("User-Agent", c.userAgent)
	req.Header.Set("Accept-Language", "zh-CN,zh;q=0.9,en;q=0.8")
	if referer != "" {
		req.Header.Set("Referer", referer)
	}
}

func encodeSearchPath(query string) (string, error) {
	q := strings.TrimSpace(query)
	if q == "" {
		return "", ErrEmptyQuery
	}
	// SubHD uses path segment: /search/{query} with URL encoding
	return url.PathEscape(q), nil
}

func wrapProvider(err error) error {
	if err == nil {
		return nil
	}
	return fmt.Errorf("%w: %v", ErrProvider, err)
}
