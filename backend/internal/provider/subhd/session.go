package subhd

import (
	"encoding/json"
	"log"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"sync"
	"time"
)

// CookieRecord is a serializable cookie used to persist SubHD sessions across
// process restarts (e.g. the 30-day WeChat verification cookie).
type CookieRecord struct {
	Name     string `json:"name"`
	Value    string `json:"value"`
	Domain   string `json:"domain,omitempty"`
	Path     string `json:"path,omitempty"`
	Expires  int64  `json:"expires,omitempty"` // Unix seconds; 0 means session cookie.
	Secure   bool   `json:"secure,omitempty"`
	HttpOnly bool   `json:"httpOnly,omitempty"`
	HostOnly bool   `json:"hostOnly,omitempty"`
}

type sessionCookie struct {
	record    CookieRecord
	expiresAt time.Time
}

// sessionJar is a small thread-safe http.CookieJar that can snapshot and
// restore its contents. It deliberately keeps SubHD-only state in memory and
// is filtered when persisted (short-lived download tokens are not stored).
type sessionJar struct {
	mu      sync.Mutex
	entries map[string]sessionCookie
}

func newSessionJar() *sessionJar {
	return &sessionJar{entries: make(map[string]sessionCookie)}
}

func cookieKey(domain, path, name string) string {
	return domain + "\x00" + path + "\x00" + name
}

func canonicalDomain(domain string) string {
	return strings.ToLower(strings.TrimPrefix(strings.TrimSpace(domain), "."))
}

func cookieDomainMatches(host, domain string) bool {
	host = strings.ToLower(host)
	domain = canonicalDomain(domain)
	if host == domain {
		return true
	}
	return strings.HasSuffix(host, "."+domain)
}

func defaultCookiePath(requestPath string) string {
	if requestPath == "" || requestPath[0] != '/' {
		return "/"
	}
	idx := strings.LastIndexByte(requestPath, '/')
	if idx <= 0 {
		return "/"
	}
	return requestPath[:idx]
}

func cookiePathMatches(requestPath, cookiePath string) bool {
	if cookiePath == "" {
		cookiePath = "/"
	}
	if requestPath == cookiePath {
		return true
	}
	if !strings.HasPrefix(requestPath, cookiePath) {
		return false
	}
	if strings.HasSuffix(cookiePath, "/") {
		return true
	}
	return len(requestPath) > len(cookiePath) && requestPath[len(cookiePath)] == '/'
}

func (j *sessionJar) SetCookies(u *url.URL, cookies []*http.Cookie) {
	if j == nil || u == nil {
		return
	}
	host := canonicalDomain(u.Hostname())
	if host == "" {
		return
	}
	now := time.Now()
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.entries == nil {
		j.entries = make(map[string]sessionCookie)
	}
	for _, c := range cookies {
		if c == nil || c.Name == "" {
			continue
		}
		domain := host
		hostOnly := true
		if rawDomain := strings.TrimSpace(c.Domain); rawDomain != "" {
			domain = canonicalDomain(rawDomain)
			if domain == "" || !cookieDomainMatches(host, domain) {
				continue
			}
			hostOnly = false
		}
		path := c.Path
		if path == "" || path[0] != '/' {
			path = defaultCookiePath(u.Path)
		}
		key := cookieKey(domain, path, c.Name)
		if c.MaxAge < 0 || (!c.Expires.IsZero() && !c.Expires.After(now)) {
			delete(j.entries, key)
			continue
		}
		expires := c.Expires
		if c.MaxAge > 0 {
			expires = now.Add(time.Duration(c.MaxAge) * time.Second)
		}
		var expiresUnix int64
		if !expires.IsZero() {
			expiresUnix = expires.Unix()
		}
		j.entries[key] = sessionCookie{
			record: CookieRecord{
				Name:     c.Name,
				Value:    c.Value,
				Domain:   domain,
				Path:     path,
				Expires:  expiresUnix,
				Secure:   c.Secure,
				HttpOnly: c.HttpOnly,
				HostOnly: hostOnly,
			},
			expiresAt: expires,
		}
	}
}

func (j *sessionJar) Cookies(u *url.URL) []*http.Cookie {
	if j == nil || u == nil {
		return nil
	}
	host := canonicalDomain(u.Hostname())
	if host == "" {
		return nil
	}
	requestPath := u.Path
	if requestPath == "" {
		requestPath = "/"
	}
	secure := strings.EqualFold(u.Scheme, "https")
	now := time.Now()

	type matchedCookie struct {
		record CookieRecord
		cookie *http.Cookie
	}
	var matched []matchedCookie

	j.mu.Lock()
	for key, entry := range j.entries {
		if !entry.expiresAt.IsZero() && !entry.expiresAt.After(now) {
			delete(j.entries, key)
			continue
		}
		rec := entry.record
		if rec.Secure && !secure {
			continue
		}
		if rec.HostOnly {
			if rec.Domain != host {
				continue
			}
		} else if !cookieDomainMatches(host, rec.Domain) {
			continue
		}
		if !cookiePathMatches(requestPath, rec.Path) {
			continue
		}
		c := &http.Cookie{
			Name:     rec.Name,
			Value:    rec.Value,
			Path:     rec.Path,
			Secure:   rec.Secure,
			HttpOnly: rec.HttpOnly,
		}
		if !rec.HostOnly {
			c.Domain = rec.Domain
		}
		if rec.Expires > 0 {
			c.Expires = time.Unix(rec.Expires, 0)
		}
		matched = append(matched, matchedCookie{record: rec, cookie: c})
	}
	j.mu.Unlock()

	sort.Slice(matched, func(i, k int) bool {
		if len(matched[i].record.Path) != len(matched[k].record.Path) {
			return len(matched[i].record.Path) > len(matched[k].record.Path)
		}
		if matched[i].record.Domain != matched[k].record.Domain {
			return matched[i].record.Domain < matched[k].record.Domain
		}
		return matched[i].record.Name < matched[k].record.Name
	})
	out := make([]*http.Cookie, 0, len(matched))
	for _, item := range matched {
		out = append(out, item.cookie)
	}
	return out
}

func (j *sessionJar) load(records []CookieRecord) {
	if j == nil || len(records) == 0 {
		return
	}
	now := time.Now()
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.entries == nil {
		j.entries = make(map[string]sessionCookie)
	}
	for _, rec := range records {
		rec.Name = strings.TrimSpace(rec.Name)
		if rec.Name == "" {
			continue
		}
		rec.Domain = canonicalDomain(rec.Domain)
		if rec.Domain == "" {
			continue
		}
		if rec.Path == "" || rec.Path[0] != '/' {
			rec.Path = "/"
		}
		var expiresAt time.Time
		if rec.Expires > 0 {
			expiresAt = time.Unix(rec.Expires, 0)
			if !expiresAt.After(now) {
				continue
			}
		}
		j.entries[cookieKey(rec.Domain, rec.Path, rec.Name)] = sessionCookie{record: rec, expiresAt: expiresAt}
	}
}

// snapshot returns non-expired cookies. When minTTL > 0, cookies that expire
// sooner than minTTL are omitted (short-lived download tokens are not useful
// across restarts).
func (j *sessionJar) snapshot(minTTL time.Duration) []CookieRecord {
	if j == nil {
		return nil
	}
	now := time.Now()
	j.mu.Lock()
	defer j.mu.Unlock()
	out := make([]CookieRecord, 0, len(j.entries))
	for key, entry := range j.entries {
		if !entry.expiresAt.IsZero() {
			if !entry.expiresAt.After(now) {
				delete(j.entries, key)
				continue
			}
			if minTTL > 0 && entry.expiresAt.Sub(now) < minTTL {
				continue
			}
		}
		out = append(out, entry.record)
	}
	sort.Slice(out, func(i, k int) bool {
		if out[i].Domain != out[k].Domain {
			return out[i].Domain < out[k].Domain
		}
		if out[i].Path != out[k].Path {
			return out[i].Path < out[k].Path
		}
		return out[i].Name < out[k].Name
	})
	return out
}

const minPersistedCookieTTL = time.Hour

func (c *Client) persistCookies() {
	if c == nil || c.jar == nil || c.onCookiesChanged == nil {
		return
	}
	records := c.jar.snapshot(minPersistedCookieTTL)
	raw, err := json.Marshal(records)
	if err != nil {
		log.Printf("subhd session cookies marshal failed err=%v", err)
		return
	}
	c.cookiePersistMu.Lock()
	if string(raw) == c.lastCookieJSON {
		c.cookiePersistMu.Unlock()
		return
	}
	c.lastCookieJSON = string(raw)
	c.cookiePersistMu.Unlock()
	c.onCookiesChanged(records)
}

func cookieRecordsFingerprint(records []CookieRecord) string {
	if len(records) == 0 {
		return "[]"
	}
	raw, err := json.Marshal(records)
	if err != nil {
		return ""
	}
	return string(raw)
}
