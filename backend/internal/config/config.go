package config

import (
	"log"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// DefaultAdminToken is used when ADMIN_TOKEN is unset. Forbidden when IsProduction().
const DefaultAdminToken = "change-me"

type Config struct {
	ServerAddr            string
	MovieMediaRoot        string
	TVMediaRoot           string
	UIDist                string
	DatabaseURL           string
	CORSAllowedOrigins    []string
	TrustForwardedHeaders bool
	AdminToken            string
	AdminTokenIsDefault   bool
	SubHDEnabled          bool
	SubHDBaseURL          string
	SubHDUserAgent        string
	SubHDProxyURL         string
	SubHDMinInterval      time.Duration
	SubHDSearchMaxPages   int
	AssrtEnabled          bool
	AssrtToken            string
	AssrtBaseURL          string
	AssrtProxyURL         string
	AssrtMinInterval      time.Duration
	SonarrEnabled         bool
	SonarrURL             string
	SonarrAPIKey          string
	JellyfinEnabled       bool
	JellyfinURL           string
	JellyfinAPIKey        string
	JellyfinPathMap       string
	// JellyfinUserID optional GUID for PlaybackInfo (API key has no user claim). Empty → auto-pick.
	JellyfinUserID string
	// StreamTicketSecret signs short-lived video stream tickets. Empty → derive from AdminToken.
	StreamTicketSecret string
	// StreamTicketTTL is how long a stream ticket remains valid.
	StreamTicketTTL time.Duration
	// MCPConfirmSecret signs MCP confirm tokens. Empty → StreamTicketSecret, then AdminToken.
	MCPConfirmSecret string
	// SettingsSecret encrypts stored provider API keys. Empty → AdminToken.
	// Decrypt always tries SettingsSecret then AdminToken so rotating this key
	// (or migrating off ADMIN_TOKEN) does not lock existing ciphertext.
	SettingsSecret string
	// MCPEnabled is the env bootstrap for Streamable MCP at /mcp (Bearer ADMIN_TOKEN).
	// Default false; DB setting mcp.enabled overrides at runtime (settings UI).
	MCPEnabled bool
	// ScanAutoEnabled is the env bootstrap for interval full-library incremental scans.
	// Default true; DB setting scan.auto_enabled overrides at runtime (settings UI).
	ScanAutoEnabled bool
	// ScanInterval is how long to wait between automatic full-library scans (default 1h).
	ScanInterval time.Duration
	// LegacyMediaRoot is true when only deprecated MEDIA_ROOT was used to set both roots.
	LegacyMediaRoot bool
}

const (
	DefaultScanInterval = time.Hour
	MinScanInterval     = time.Minute
	MaxScanInterval     = 168 * time.Hour
)

// IsProduction reports whether APP_ENV/ENV is production (or prod).
// Used to refuse insecure defaults such as the default admin token.
func IsProduction() bool {
	env := strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV")))
	if env == "" {
		env = strings.ToLower(strings.TrimSpace(os.Getenv("ENV")))
	}
	return env == "production" || env == "prod"
}

func Load() Config {
	legacyRoot := strings.TrimSpace(os.Getenv("MEDIA_ROOT"))
	movieDefault := "./media/movies"
	tvDefault := "./media/tv"
	legacyOnly := false
	if legacyRoot != "" {
		movieDefault = legacyRoot
		tvDefault = legacyRoot
		if strings.TrimSpace(os.Getenv("MOVIE_MEDIA_ROOT")) == "" && strings.TrimSpace(os.Getenv("TV_MEDIA_ROOT")) == "" {
			legacyOnly = true
			log.Printf("MEDIA_ROOT is deprecated; set MOVIE_MEDIA_ROOT and TV_MEDIA_ROOT instead")
		}
	}

	adminToken := strings.TrimSpace(os.Getenv("ADMIN_TOKEN"))
	adminTokenIsDefault := false
	if adminToken == "" || adminToken == DefaultAdminToken {
		adminToken = DefaultAdminToken
		adminTokenIsDefault = true
	}

	cfg := Config{
		ServerAddr:            getEnv("SERVER_ADDR", ":9307"),
		MovieMediaRoot:        getEnv("MOVIE_MEDIA_ROOT", movieDefault),
		TVMediaRoot:           getEnv("TV_MEDIA_ROOT", tvDefault),
		UIDist:                getEnv("UI_DIST", "./frontend/out"),
		DatabaseURL:           strings.TrimSpace(os.Getenv("DATABASE_URL")),
		CORSAllowedOrigins:    splitOrigins(os.Getenv("CORS_ALLOWED_ORIGINS")),
		TrustForwardedHeaders: parseBool(os.Getenv("TRUST_FORWARDED_HEADERS")),
		AdminToken:            adminToken,
		AdminTokenIsDefault:   adminTokenIsDefault,
		SubHDEnabled:          parseBoolDefaultTrue(os.Getenv("SUBHD_ENABLED")),
		SubHDBaseURL:          getEnv("SUBHD_BASE_URL", "https://subhd.tv"),
		SubHDUserAgent:        getEnv("SUBHD_USER_AGENT", ""),
		SubHDProxyURL:         strings.TrimSpace(os.Getenv("SUBHD_PROXY")),
		SubHDMinInterval:      parseDuration(os.Getenv("SUBHD_MIN_INTERVAL"), 3*time.Second),
		SubHDSearchMaxPages:   parsePositiveInt(os.Getenv("SUBHD_SEARCH_MAX_PAGES"), 1),
		AssrtToken:            strings.TrimSpace(os.Getenv("ASSRT_TOKEN")),
		AssrtBaseURL:          getEnv("ASSRT_BASE_URL", "https://api.assrt.net"),
		AssrtProxyURL:         strings.TrimSpace(os.Getenv("ASSRT_PROXY")),
		AssrtMinInterval:      parseDuration(os.Getenv("ASSRT_MIN_INTERVAL"), 3*time.Second),
		SonarrURL:             strings.TrimRight(strings.TrimSpace(os.Getenv("SONARR_URL")), "/"),
		SonarrAPIKey:          strings.TrimSpace(os.Getenv("SONARR_API_KEY")),
		JellyfinURL:           strings.TrimRight(strings.TrimSpace(os.Getenv("JELLYFIN_URL")), "/"),
		JellyfinAPIKey:        strings.TrimSpace(os.Getenv("JELLYFIN_API_KEY")),
		JellyfinPathMap:       strings.TrimSpace(os.Getenv("JELLYFIN_PATH_MAP")),
		JellyfinUserID:        strings.TrimSpace(os.Getenv("JELLYFIN_USER_ID")),
		StreamTicketSecret:    strings.TrimSpace(os.Getenv("STREAM_TICKET_SECRET")),
		StreamTicketTTL:       parseDuration(os.Getenv("STREAM_TICKET_TTL"), 15*time.Minute),
		MCPConfirmSecret:      strings.TrimSpace(os.Getenv("MCP_CONFIRM_SECRET")),
		SettingsSecret:        strings.TrimSpace(os.Getenv("SETTINGS_SECRET")),
		MCPEnabled:            parseBool(os.Getenv("MCP_ENABLED")),
		ScanAutoEnabled:       parseBoolDefaultTrue(os.Getenv("SCAN_AUTO_ENABLED")),
		ScanInterval:          clampScanInterval(parseDuration(os.Getenv("SCAN_INTERVAL"), DefaultScanInterval)),
		LegacyMediaRoot:       legacyOnly,
	}

	// ASSRT: enabled when token is configured, unless ASSRT_ENABLED explicitly disables.
	if cfg.AssrtToken != "" && cfg.AssrtBaseURL != "" {
		cfg.AssrtEnabled = parseBoolDefaultTrue(os.Getenv("ASSRT_ENABLED"))
	} else {
		cfg.AssrtEnabled = false
	}

	// Sonarr: enabled when URL+key set, unless SONARR_ENABLED explicitly disables.
	if cfg.SonarrURL != "" && cfg.SonarrAPIKey != "" {
		cfg.SonarrEnabled = parseBoolDefaultTrue(os.Getenv("SONARR_ENABLED"))
	} else {
		cfg.SonarrEnabled = false
	}

	// Jellyfin: enabled when URL+key set, unless JELLYFIN_ENABLED explicitly disables.
	if cfg.JellyfinURL != "" && cfg.JellyfinAPIKey != "" {
		cfg.JellyfinEnabled = parseBoolDefaultTrue(os.Getenv("JELLYFIN_ENABLED"))
	} else {
		cfg.JellyfinEnabled = false
	}

	if abs, err := filepath.Abs(cfg.MovieMediaRoot); err == nil {
		cfg.MovieMediaRoot = abs
	}
	if abs, err := filepath.Abs(cfg.TVMediaRoot); err == nil {
		cfg.TVMediaRoot = abs
	}
	if abs, err := filepath.Abs(cfg.UIDist); err == nil {
		cfg.UIDist = abs
	}

	return cfg
}

// Validate returns a non-nil error when the config is unsafe for the current environment.
func (c Config) Validate() error {
	if strings.TrimSpace(c.DatabaseURL) == "" {
		return errDatabaseURLRequired
	}
	if IsProduction() && strings.TrimSpace(c.StreamTicketSecret) == "" {
		return errStreamTicketSecretRequired
	}
	if IsProduction() && c.LegacyMediaRoot {
		return errMediaRootDeprecated
	}
	if c.AdminTokenIsDefault {
		if IsProduction() {
			return errDefaultAdminTokenInProduction
		}
		if !AllowInsecureDefaultAdminToken() {
			return errDefaultAdminTokenRejected
		}
	}
	return nil
}

// AllowInsecureDefaultAdminToken reports whether the insecure default ADMIN_TOKEN
// is explicitly permitted (local dev only).
func AllowInsecureDefaultAdminToken() bool {
	return parseBool(os.Getenv("ALLOW_INSECURE_DEFAULT_ADMIN_TOKEN"))
}

var errDefaultAdminTokenInProduction = &ConfigError{
	Message: "ADMIN_TOKEN must be set to a strong secret in production (default \"change-me\" is not allowed)",
}

var errDefaultAdminTokenRejected = &ConfigError{
	Message: "ADMIN_TOKEN is the insecure default \"change-me\"; set ADMIN_TOKEN to a strong secret, or set ALLOW_INSECURE_DEFAULT_ADMIN_TOKEN=true for local development only",
}

var errDatabaseURLRequired = &ConfigError{
	Message: "DATABASE_URL is required (PostgreSQL only; SQLite is no longer supported)",
}

var errStreamTicketSecretRequired = &ConfigError{
	Message: "STREAM_TICKET_SECRET must be set in production (do not reuse ADMIN_TOKEN)",
}

var errMediaRootDeprecated = &ConfigError{
	Message: "MEDIA_ROOT is deprecated; set MOVIE_MEDIA_ROOT and TV_MEDIA_ROOT in production",
}

// ConfigError is a user-facing configuration problem.
type ConfigError struct {
	Message string
}

func (e *ConfigError) Error() string {
	if e == nil {
		return "config error"
	}
	return e.Message
}

func getEnv(key string, fallback string) string {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	return value
}

func splitOrigins(raw string) []string {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, part := range parts {
		trimmed := strings.TrimSpace(part)
		if trimmed == "" {
			continue
		}
		out = append(out, trimmed)
	}
	return out
}

func parseBool(raw string) bool {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "1", "true", "yes", "on":
		return true
	default:
		return false
	}
}

// parseBoolDefaultTrue treats empty as true; only explicit false-like values disable.
func parseBoolDefaultTrue(raw string) bool {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "0", "false", "no", "off":
		return false
	default:
		return true
	}
}

func parseDuration(raw string, fallback time.Duration) time.Duration {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return fallback
	}
	d, err := time.ParseDuration(trimmed)
	if err != nil || d <= 0 {
		return fallback
	}
	return d
}

func clampScanInterval(d time.Duration) time.Duration {
	if d < MinScanInterval {
		if d > 0 {
			log.Printf("SCAN_INTERVAL below %s, using %s", MinScanInterval, MinScanInterval)
		}
		return MinScanInterval
	}
	if d > MaxScanInterval {
		log.Printf("SCAN_INTERVAL above %s, using %s", MaxScanInterval, MaxScanInterval)
		return MaxScanInterval
	}
	return d
}

func parsePositiveInt(raw string, fallback int) int {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return fallback
	}
	n := 0
	for _, r := range trimmed {
		if r < '0' || r > '9' {
			return fallback
		}
		n = n*10 + int(r-'0')
	}
	if n <= 0 {
		return fallback
	}
	return n
}

func RedactDatabaseURL(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}

	parsed, err := url.Parse(trimmed)
	if err == nil && parsed.Scheme != "" {
		if parsed.User != nil {
			username := parsed.User.Username()
			if _, hasPassword := parsed.User.Password(); hasPassword {
				parsed.User = url.UserPassword(username, "xxxxx")
			} else {
				parsed.User = url.User(username)
			}
		}
		return parsed.String()
	}

	parts := strings.Fields(trimmed)
	for i, part := range parts {
		if strings.HasPrefix(strings.ToLower(part), "password=") {
			parts[i] = "password=xxxxx"
		}
	}
	return strings.Join(parts, " ")
}
