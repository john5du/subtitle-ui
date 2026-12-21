package subhd

import "subtitle-ui/backend/internal/provider"

// ResolveInstallable turns a downloaded payload into one subtitle file (zip/7z/rar-aware).
// It delegates to the shared provider implementation.
func ResolveInstallable(dl *DownloadedFile, preferredEntry string) (*ResolvedSubtitle, error) {
	return provider.ResolveInstallable(dl, preferredEntry)
}
