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
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", fmt.Errorf("empty base url")
	}
	u, err := url.Parse(raw)
	if err != nil {
		return "", fmt.Errorf("invalid base url: %w", err)
	}
	switch strings.ToLower(u.Scheme) {
	case "http", "https":
	default:
		return "", fmt.Errorf("base url must use http or https")
	}
	if u.Host == "" {
		return "", fmt.Errorf("base url missing host")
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
	switch strings.ToLower(u.Scheme) {
	case "socks5", "socks5h", "socks":
		dialer, err := xproxy.FromURL(u, xproxy.Direct)
		if err != nil {
			return nil, err
		}
		contextDialer, ok := dialer.(xproxy.ContextDialer)
		transport := &http.Transport{
			Proxy:                 nil,
			ForceAttemptHTTP2:     true,
			MaxIdleConns:          10,
			IdleConnTimeout:       90 * time.Second,
			TLSHandshakeTimeout:   15 * time.Second,
			ExpectContinueTimeout: 1 * time.Second,
		}
		if ok {
			transport.DialContext = contextDialer.DialContext
		} else {
			transport.DialContext = func(_ context.Context, network, addr string) (net.Conn, error) {
				return dialer.Dial(network, addr)
			}
		}
		return transport, nil
	case "http", "https":
		return &http.Transport{
			Proxy:                 http.ProxyURL(u),
			ForceAttemptHTTP2:     true,
			MaxIdleConns:          10,
			IdleConnTimeout:       90 * time.Second,
			TLSHandshakeTimeout:   15 * time.Second,
			ExpectContinueTimeout: 1 * time.Second,
		}, nil
	default:
		return nil, fmt.Errorf("unsupported proxy scheme %q", u.Scheme)
	}
}

// NewHTTPClient builds an http.Client with an optional outbound proxy.
func NewHTTPClient(timeout time.Duration, proxyRaw string) (*http.Client, error) {
	client := &http.Client{Timeout: timeout}
	transport, err := BuildTransport(proxyRaw)
	if err != nil {
		return nil, err
	}
	if transport != nil {
		client.Transport = transport
	}
	return client, nil
}
