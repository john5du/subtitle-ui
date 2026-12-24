package app

import (
	"context"
	"errors"
	"fmt"
	"hash/fnv"
	"log"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"subtitle-ui/backend/internal/config"
	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/provider"
	"subtitle-ui/backend/internal/provider/assrt"
	"subtitle-ui/backend/internal/provider/jellyfin"
	"subtitle-ui/backend/internal/provider/sonarr"
	"subtitle-ui/backend/internal/provider/subhd"
	"subtitle-ui/backend/internal/scanner"
	"subtitle-ui/backend/internal/store"
)

var (
	ErrNotFound         = errors.New("not found")
	ErrBadRequest       = errors.New("bad request")
	ErrUnsafePath       = errors.New("unsafe path")
	ErrInvalidFileType  = errors.New("invalid subtitle file extension")
	ErrProviderDisabled = errors.New("provider disabled")
	// ErrProviderCapability: the provider does not support the requested optional capability.
	ErrProviderCapability = errors.New("provider capability unsupported")
	// ErrPreviewUnavailable: Jellyfin cannot produce a browser-playable preview for this file.
	ErrPreviewUnavailable = errors.New("preview unavailable")
)

const (
	systemOperationVideoID = "SYSTEM"
	defaultLogPageSize     = 8
	settingASSTemplate     = "subtitle_conversion.ass_template"
	settingSourceEncoding  = "subtitle_conversion.source_encoding_default"
	settingSubHDEnabled    = "subhd.enabled"
	settingSubHDBaseURL    = "subhd.base_url"
	settingSubHDProxy      = "subhd.proxy"
	settingSubHDCookies    = "subhd.session_cookies"
	defaultSubHDBaseURL    = "https://subhd.tv"
	settingAssrtEnabled    = "assrt.enabled"
	settingAssrtToken      = "assrt.token"
	settingAssrtBaseURL    = "assrt.base_url"
	settingAssrtProxy      = "assrt.proxy"
	defaultAssrtBaseURL    = "https://api.assrt.net"
	settingSonarrEnabled   = "sonarr.enabled"
	settingSonarrURL       = "sonarr.url"
	settingSonarrAPIKey    = "sonarr.api_key"
	settingJellyfinEnabled = "jellyfin.enabled"
	settingJellyfinURL     = "jellyfin.url"
	settingJellyfinAPIKey  = "jellyfin.api_key"
	settingJellyfinPathMap = "jellyfin.path_map"
	settingMCPEnabled      = "mcp.enabled"
	settingScanAutoEnabled = "scan.auto_enabled"
	settingScanInterval    = "scan.interval"
)

type scanStatus struct {
	mu        sync.RWMutex
	running   bool
	startedAt *time.Time
}

type Service struct {
	cfg     config.Config
	scanner *scanner.Scanner
	store   *store.Store

	providers *provider.Registry
	packCache *packCache

	sonarrMu sync.RWMutex
	sonarr   *sonarr.Client

	jellyfinMu sync.RWMutex
	jellyfin   *jellyfin.Client

	scanRunMu sync.Mutex
	scan      scanStatus

	scanSchedMu     sync.Mutex
	scanSchedCancel context.CancelFunc
	scanSchedParent context.Context

	dirScanMu   sync.RWMutex
	lastDirScan domain.DirectoryScanResult

	// Striped mutexes serialize subtitle disk+DB mutations without unbounded growth.
	videoLocks [256]sync.Mutex

	// mcpEnabled is hot-reloaded from DB (env bootstrap default false).
	mcpEnabled atomic.Bool

	// confirmNonces enforces single-use MCP confirm tokens.
	confirmNonces usedConfirmNonces

	refreshSubtitlesHook func(videoID string, targetPath string, sourceOverrides map[string]subtitleSourceOverride) (domain.Video, domain.Subtitle, error)
}

// SubHDParseStats returns HTML parse telemetry when the live SubHD client is in use.
func (s *Service) SubHDParseStats() (subhd.ParseStats, bool) {
	if s == nil || s.providers == nil {
		return subhd.ParseStats{}, false
	}
	src, ok := s.providers.Get(provider.IDSubHD)
	if !ok {
		return subhd.ParseStats{}, false
	}
	type parseStatter interface {
		ParseStats() subhd.ParseStats
	}
	if st, ok := src.(parseStatter); ok {
		return st.ParseStats(), true
	}
	return subhd.ParseStats{}, false
}

func domainSubHDParseStats(stats subhd.ParseStats) domain.SubHDParseStats {
	return domain.SubHDParseStats{
		Searches:       stats.Searches,
		ParseOK:        stats.ParseOK,
		EmptyResults:   stats.EmptyResults,
		LayoutWarnings: stats.LayoutWarnings,
		CardWarnings:   stats.CardWarnings,
		LastWarning:    stats.LastWarning,
		LastWarningAt:  stats.LastWarningAt,
	}
}

func NewService(cfg config.Config) (*Service, error) {
	st, err := store.Open(cfg.DatabaseURL)
	if err != nil {
		return nil, err
	}
	providers := provider.NewRegistry()
	providers.Register(subhd.New(subhd.Options{
		Enabled:     cfg.SubHDEnabled,
		BaseURL:     cfg.SubHDBaseURL,
		UserAgent:   cfg.SubHDUserAgent,
		ProxyURL:    cfg.SubHDProxyURL,
		MinInterval: cfg.SubHDMinInterval,
	}))
	providers.Register(assrt.New(assrt.Options{
		Enabled:     cfg.AssrtEnabled,
		Token:       cfg.AssrtToken,
		BaseURL:     cfg.AssrtBaseURL,
		ProxyURL:    cfg.AssrtProxyURL,
		MinInterval: cfg.AssrtMinInterval,
	}))
	svc := &Service{
		cfg:       cfg,
		scanner:   scanner.New(),
		store:     st,
		providers: providers,
		packCache: newPackCache(),
		sonarr: sonarr.New(sonarr.Options{
			Enabled: cfg.SonarrEnabled,
			BaseURL: cfg.SonarrURL,
			APIKey:  cfg.SonarrAPIKey,
		}),
	}
	{
		maps, err := jellyfin.ParsePathMaps(cfg.JellyfinPathMap)
		if err != nil {
			log.Printf("JELLYFIN_PATH_MAP invalid, ignoring: %v", err)
			maps = nil
		}
		svc.jellyfin = jellyfin.New(jellyfin.Options{
			Enabled:  cfg.JellyfinEnabled,
			BaseURL:  cfg.JellyfinURL,
			APIKey:   cfg.JellyfinAPIKey,
			UserID:   cfg.JellyfinUserID,
			PathMaps: maps,
		})
	}
	if err := svc.applyStoredSubHDConfig(); err != nil {
		_ = st.Close()
		return nil, err
	}
	if err := svc.applyStoredAssrtConfig(); err != nil {
		_ = st.Close()
		return nil, err
	}
	if err := svc.applyStoredSonarrConfig(); err != nil {
		_ = st.Close()
		return nil, err
	}
	if err := svc.applyStoredJellyfinConfig(); err != nil {
		_ = st.Close()
		return nil, err
	}
	if err := svc.applyStoredMCPConfig(); err != nil {
		_ = st.Close()
		return nil, err
	}
	if err := svc.backfillTVSeriesKeys(); err != nil {
		_ = st.Close()
		return nil, err
	}
	return svc, nil
}

// SonarrEnabled reports whether Sonarr integration is configured on.
func (s *Service) SonarrEnabled() bool {
	c := s.sonarrClient()
	return c != nil && c.Enabled()
}

// subhdClient returns the registered SubHD provider (nil if unregistered).
func (s *Service) subhdClient() provider.Source {
	return s.subtitleProvider(provider.IDSubHD)
}

// SubHDEnabled reports whether SubHD provider is configured on.
func (s *Service) SubHDEnabled() bool {
	c := s.subhdClient()
	return c != nil && c.Enabled()
}

func (s *Service) rebuildSubHDClient(enabled bool, baseURL, proxy string) {
	cookies := s.loadSubHDSessionCookies()
	client := subhd.New(subhd.Options{
		Enabled:          enabled,
		BaseURL:          baseURL,
		UserAgent:        s.cfg.SubHDUserAgent,
		ProxyURL:         proxy,
		MinInterval:      s.cfg.SubHDMinInterval,
		Cookies:          cookies,
		OnCookiesChanged: s.saveSubHDSessionCookies,
	})
	if prev, ok := s.providers.Get(provider.IDSubHD); ok {
		if st, ok := prev.(interface{ ParseStats() subhd.ParseStats }); ok {
			client.RestoreParseStats(st.ParseStats())
		}
	}
	s.providers.Register(client)
}

func (s *Service) Close() error {
	s.stopScanScheduler()
	return s.store.Close()
}

// Ping checks that the backing database is reachable.
func (s *Service) Ping(ctx context.Context) error {
	if s == nil || s.store == nil {
		return errors.New("service is not initialized")
	}
	return s.store.Ping(ctx)
}

func (s *Service) lockVideo(videoID string) *sync.Mutex {
	h := fnv.New32a()
	_, _ = h.Write([]byte(strings.ToLower(strings.TrimSpace(videoID))))
	return &s.videoLocks[h.Sum32()%uint32(len(s.videoLocks))]
}

func (s *Service) CheckMediaRootWritePermissions() []string {
	roots := uniqueCleanPaths(s.cfg.MovieMediaRoot, s.cfg.TVMediaRoot)
	issues := make([]string, 0, len(roots))
	for _, root := range roots {
		if err := ensureDirectoryWritable(root); err != nil {
			msg := fmt.Sprintf("media root %s is not writable: %v", root, err)
			issues = append(issues, msg)
			s.recordOp("permission_check", systemOperationVideoID, root, "", "error", msg)
		}
	}
	return issues
}
