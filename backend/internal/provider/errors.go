package provider

import (
	"errors"
	"fmt"
	"strings"

	"subtitle-ui/backend/internal/archive"
)

// Shared provider error categories. Providers return these (directly or
// wrapped) so the app layer can map them to HTTP/MCP errors without knowing
// which provider produced them.
var (
	ErrDisabled             = errors.New("provider disabled")
	ErrRateLimited          = errors.New("provider rate limited")
	ErrVerificationRequired = errors.New("provider verification required")
	ErrDailyLimitReached    = errors.New("provider daily download limit reached")
	ErrTokenExpired         = errors.New("provider download token expired")
	ErrUnsupportedArchive   = errors.New("unsupported archive format")
	ErrMultipleEntries      = errors.New("archive contains multiple subtitle files")
	ErrNoSubtitleInArchive  = errors.New("archive contains no installable subtitle")
	ErrNotInstallable       = errors.New("subtitle format is not installable")
	ErrEmptyID              = errors.New("empty subtitle id")
	ErrEmptyQuery           = errors.New("empty search query")
	ErrProvider             = errors.New("provider error")
	ErrUnauthorized         = errors.New("provider authorization failed")
	ErrNotFound             = errors.New("provider resource not found")
)

// MessageError attaches a user-facing message to a shared error category.
// The app layer maps the category (via errors.Is / Unwrap) while surfacing
// Error() to the user, so provider-specific guidance stays in the provider.
type MessageError struct {
	Category error
	Message  string
}

func (e *MessageError) Error() string {
	if e == nil {
		return ""
	}
	return e.Message
}

func (e *MessageError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Category
}

// MultipleEntriesError is returned when a downloaded archive has more than one
// installable subtitle and the caller must pick an entry explicitly.
type MultipleEntriesError struct {
	Entries []archive.Entry
}

func (e *MultipleEntriesError) Error() string {
	if e == nil || len(e.Entries) == 0 {
		return ErrMultipleEntries.Error()
	}
	names := make([]string, 0, len(e.Entries))
	for _, ent := range e.Entries {
		names = append(names, ent.Path)
	}
	return fmt.Sprintf("%s: %s", ErrMultipleEntries.Error(), strings.Join(names, ", "))
}

func (e *MultipleEntriesError) Unwrap() error {
	return ErrMultipleEntries
}
