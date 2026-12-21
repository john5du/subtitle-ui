package httpx

import "testing"

func TestNormalizeBaseURL(t *testing.T) {
	got, err := NormalizeBaseURL(" https://subhd.tv/path/?x=1#frag ")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if got != "https://subhd.tv/path" {
		t.Fatalf("got %q", got)
	}
	for _, raw := range []string{"", "ftp://x", "https://"} {
		if _, err := NormalizeBaseURL(raw); err == nil {
			t.Fatalf("expected error for %q", raw)
		}
	}
}

func TestNormalizeProxyURLAndTransport(t *testing.T) {
	got, err := NormalizeProxyURL("socks5h://127.0.0.1:1080")
	if err != nil || got != "socks5://127.0.0.1:1080" {
		t.Fatalf("got %q, %v", got, err)
	}
	if got, err := NormalizeProxyURL(""); err != nil || got != "" {
		t.Fatalf("empty proxy got %q, %v", got, err)
	}
	if _, err := NormalizeProxyURL("ftp://127.0.0.1:21"); err == nil {
		t.Fatal("expected unsupported proxy scheme error")
	}
	if tr, err := BuildTransport(""); err != nil || tr != nil {
		t.Fatalf("empty transport got %v, %v", tr, err)
	}
	if tr, err := BuildTransport("http://127.0.0.1:8080"); err != nil || tr == nil {
		t.Fatalf("http transport got %v, %v", tr, err)
	}
}
