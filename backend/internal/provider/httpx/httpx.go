// Package httpx contains shared HTTP helpers for subtitle providers
// (base URL / proxy validation, proxy transport, rate limiting).
package httpx

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"

	xproxy "golang.org/x/net/proxy"
)

// NormalizeBaseURL validates and normalizes a provider site base URL.
func NormalizeBaseURL(raw string) (string, error) {
	return NormalizeServiceURL(raw, "base")
}

// NormalizeServiceURL includes the service name in validation errors.
func NormalizeServiceURL(raw, name string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", fmt.Errorf("empty %s url", name)
	}
	u, err := url.Parse(raw)
	if err != nil {
		return "", fmt.Errorf("invalid %s url: %w", name, err)
	}
	switch strings.ToLower(u.Scheme) {
	case "http", "https":
	default:
		return "", fmt.Errorf("%s url must use http or https", name)
	}
	if u.Host == "" {
		return "", fmt.Errorf("%s url missing host", name)
	}
	u.Fragment = ""
	u.RawQuery = ""
	return strings.TrimRight(u.String(), "/"), nil
}

// NormalizeProxyURL validates an optional outbound proxy URL.
// Empty input returns ("", nil).
func NormalizeProxyURL(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", nil
	}
	normalized := raw
	if strings.HasPrefix(strings.ToLower(normalized), "socks://") {
		normalized = "socks5://" + normalized[len("socks://"):]
	}
	if strings.HasPrefix(strings.ToLower(normalized), "socks5h://") {
		normalized = "socks5://" + normalized[len("socks5h://"):]
	}
	u, err := url.Parse(normalized)
	if err != nil {
		return "", fmt.Errorf("invalid proxy url: %w", err)
	}
	switch strings.ToLower(u.Scheme) {
	case "socks5", "socks5h", "socks", "http", "https":
	default:
		return "", fmt.Errorf("unsupported proxy scheme %q", u.Scheme)
	}
	if u.Host == "" {
		return "", fmt.Errorf("proxy url missing host")
	}
	return normalized, nil
}

// BuildTransport returns an http.RoundTripper for an optional proxy URL.
// Returns (nil, nil) when proxyRaw is empty.
func BuildTransport(proxyRaw string) (http.RoundTripper, error) {
	proxyRaw, err := NormalizeProxyURL(proxyRaw)
	if err != nil {
		return nil, err
	}
	if proxyRaw == "" {
		return nil, nil
	}
	u, err := url.Parse(proxyRaw)
	if err != nil {
		return nil, err
	}
	transport := &http.Transport{
		ForceAttemptHTTP2:     true,
		MaxIdleConns:          10,
		IdleConnTimeout:       90 * time.Second,
		TLSHandshakeTimeout:   15 * time.Second,
		ExpectContinueTimeout: 1 * time.Second,
	}
	switch strings.ToLower(u.Scheme) {
	case "socks5", "socks5h", "socks":
		dialer, err := xproxy.FromURL(u, xproxy.Direct)
		if err != nil {
			return nil, err
		}
		contextDialer, ok := dialer.(xproxy.ContextDialer)
		if ok {
			transport.DialContext = contextDialer.DialContext
		} else {
			transport.DialContext = func(_ context.Context, network, addr string) (net.Conn, error) {
				return dialer.Dial(network, addr)
			}
		}
	case "http", "https":
		transport.Proxy = http.ProxyURL(u)
	default:
		return nil, fmt.Errorf("unsupported proxy scheme %q", u.Scheme)
	}
	return transport, nil
}

// SubtitleClient uses an injected client as-is. Provider settings validate the
// proxy before saving; an unusable bootstrap proxy keeps the default transport.
func SubtitleClient(custom *http.Client, proxyRaw string) *http.Client {
	if custom != nil {
		return custom
	}
	transport, _ := BuildTransport(proxyRaw)
	return &http.Client{Timeout: 60 * time.Second, Transport: transport}
}
