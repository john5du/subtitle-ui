package subhd

import (
	"errors"
	"time"

	"subtitle-ui/backend/internal/provider"
)

// Shared provider errors are aliases so existing subhd.* callers/tests keep
// working while the app layer maps the generic provider categories.
var (
	ErrDisabled            = provider.ErrDisabled
	ErrRateLimited         = provider.ErrRateLimited
	ErrTokenExpired        = provider.ErrTokenExpired
	ErrUnsupportedArchive  = provider.ErrUnsupportedArchive
	ErrMultipleEntries     = provider.ErrMultipleEntries
	ErrNoSubtitleInArchive = provider.ErrNoSubtitleInArchive
	ErrNotInstallable      = provider.ErrNotInstallable
	ErrEmptySID            = provider.ErrEmptyID
	ErrEmptyQuery          = provider.ErrEmptyQuery
	ErrProvider            = provider.ErrProvider
)

// SubHD-specific errors carry user-facing guidance via provider.MessageError,
// while still mapping to generic categories for the app layer.
var (
	// ErrCaptchaFailed: SubHD's legacy image captcha could not be solved.
	ErrCaptchaFailed = &provider.MessageError{
		Category: provider.ErrVerificationRequired,
		Message:  "subhd captcha failed",
	}
	// ErrWechatVerificationRequired: SubHD requires the WeChat official-account gate.
	ErrWechatVerificationRequired = &provider.MessageError{
		Category: provider.ErrVerificationRequired,
		Message:  "SubHD 需要微信验证，请到 设置 → SubHD → 微信验证 完成验证后重试",
	}
	// ErrTurnstileRequired: SubHD requires Cloudflare Turnstile human verification.
	ErrTurnstileRequired = &provider.MessageError{
		Category: provider.ErrVerificationRequired,
		Message:  "SubHD 要求人机验证，暂时无法自动完成，请稍后重试",
	}
	// ErrDailyLimitReached: SubHD free daily download limit reached.
	ErrDailyLimitReached = &provider.MessageError{
		Category: provider.ErrDailyLimitReached,
		Message:  "SubHD 今日下载次数已达上限，请明天再试",
	}
)

// ErrParseFragile is returned only for severe HTML layout breaks (optional hard-fail paths).
var ErrParseFragile = errors.New("subhd html layout may have changed")

// Search parse warning codes (machine-readable for UI / health).
const (
	// WarningHTMLLayout means response looked like a SubHD page but card markup did not match.
	WarningHTMLLayout = "html_layout_changed"
	// WarningCardsUnparsed means cards were split but none yielded a valid SID.
	WarningCardsUnparsed = "cards_unparsed"
)

// Shared provider-level types (kept as aliases for existing subhd.* callers).
type (
	// SearchResult is one subtitle listing from a provider.
	SearchResult = provider.SearchResult
	// SearchPage is a parsed search response.
	SearchPage = provider.SearchPage
	// TitlePage is a SubHD /d/{doubanId} media detail page.
	TitlePage = provider.TitlePage
	// DownloadedFile is raw payload from the provider after download.
	DownloadedFile = provider.DownloadedFile
	// ResolvedSubtitle is a single installable subtitle extracted from a download.
	ResolvedSubtitle = provider.ResolvedSubtitle
	// MultipleEntriesError is returned when an archive needs an explicit entry pick.
	MultipleEntriesError = provider.MultipleEntriesError
)

// ParseStats is cumulative SubHD HTML parse telemetry (process lifetime).
type ParseStats struct {
	Searches       int64      `json:"searches"`
	ParseOK        int64      `json:"parseOk"`
	EmptyResults   int64      `json:"emptyResults"`
	LayoutWarnings int64      `json:"layoutWarnings"`
	CardWarnings   int64      `json:"cardWarnings"`
	LastWarning    string     `json:"lastWarning,omitempty"`
	LastWarningAt  *time.Time `json:"lastWarningAt,omitempty"`
}
