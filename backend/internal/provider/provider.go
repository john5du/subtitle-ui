// Package provider defines the shared contract between subtitle sources and
// the app layer. Concrete providers live in subpackages (e.g. provider/subhd)
// and register themselves by ID.
package provider

import (
	"context"
	"strings"
)

// Built-in provider IDs. New providers define their own stable lowercase ID.
const (
	IDSubHD = "subhd"
	IDAssrt = "assrt"
)

// Capability names reported by the provider discovery endpoint.
const (
	CapabilitySeasonPacks      = "season_packs"
	CapabilityVerificationGate = "verification_gate"
)

// Source is the minimal contract every subtitle provider must implement.
type Source interface {
	// ID is the stable lowercase provider identifier used in routes/config.
	ID() string
	// Name is the human-readable provider name.
	Name() string
	// Enabled reports whether the provider is currently usable.
	Enabled() bool
	// Search finds subtitles for a query, one page at a time.
	Search(ctx context.Context, query string, page int) (*SearchPage, error)
	// Download fetches the raw subtitle payload (plain file or archive) for sid.
	Download(ctx context.Context, sid string) (*DownloadedFile, error)
	// PageURL returns the human-facing detail page URL for sid (may be empty).
	PageURL(sid string) string
}

// TitlePackSource is an optional capability for providers that can list season
// packs from a title page (e.g. SubHD's /d/{doubanId} 合集 section).
type TitlePackSource interface {
	Source
	ListTitlePacks(ctx context.Context, titleID string) (*TitlePage, error)
}

// SeasonPackSource is an optional capability for providers that have no
// title/collection page but can return season-pack candidates from search.
type SeasonPackSource interface {
	Source
	SearchSeasonPacks(ctx context.Context, query string, season int, page int) (*SearchPage, error)
}

// SearchResult is one subtitle listing returned by any provider.
// SID is the provider-scoped subtitle identifier.
type SearchResult struct {
	SID           string   `json:"sid"`
	Title         string   `json:"title"`
	Version       string   `json:"version"`
	PageURL       string   `json:"pageUrl,omitempty"`
	FileCount     int      `json:"fileCount,omitempty"`
	PackCandidate bool     `json:"packCandidate,omitempty"`
	Langs         []string `json:"langs,omitempty"`
	Format        string   `json:"format,omitempty"`
	SourceTag     string   `json:"sourceTag,omitempty"`
	Size          string   `json:"size,omitempty"`
	Downloads     string   `json:"downloads,omitempty"`
	Publisher     string   `json:"publisher,omitempty"`
	DoubanID      string   `json:"doubanId,omitempty"`
	Installable   bool     `json:"installable"`
}

// SearchPage is a parsed search response.
type SearchPage struct {
	Provider string         `json:"provider,omitempty"`
	Query    string         `json:"query"`
	Page     int            `json:"page"`
	Total    string         `json:"total,omitempty"`
	Items    []SearchResult `json:"items"`
	// Warning is a machine-readable parse issue code (provider-specific).
	// Search still returns 200 with partial/empty items for graceful degrade.
	Warning string `json:"warning,omitempty"`
}

// TitlePage is a title detail page listing packs (season/collection listings).
// DoubanID is the provider-scoped title identifier (SubHD uses Douban IDs).
type TitlePage struct {
	DoubanID string         `json:"doubanId"`
	Title    string         `json:"title,omitempty"`
	Packs    []SearchResult `json:"packs"`
}

// DownloadedFile is the raw payload fetched by a provider.
type DownloadedFile struct {
	SID      string
	URL      string
	FileName string
	Data     []byte
}

// ResolvedSubtitle is a single installable subtitle extracted from a download.
type ResolvedSubtitle struct {
	SID      string
	FileName string
	Ext      string
	Data     []byte
	Source   string // original version/name hint
	URL      string // download URL at fetch time
}

// NormalizeID canonicalizes a provider ID for lookup/routes.
func NormalizeID(id string) string {
	return strings.ToLower(strings.TrimSpace(id))
}
