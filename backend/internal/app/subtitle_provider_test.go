package app

import (
	"context"
	"errors"
	"testing"

	"subtitle-ui/backend/internal/provider"
)

type fakeSubtitleSource struct {
	id      string
	name    string
	enabled bool
}

func (f *fakeSubtitleSource) ID() string            { return f.id }
func (f *fakeSubtitleSource) Name() string          { return f.name }
func (f *fakeSubtitleSource) Enabled() bool         { return f.enabled }
func (f *fakeSubtitleSource) PageURL(string) string { return "" }
func (f *fakeSubtitleSource) Search(context.Context, string, int) (*provider.SearchPage, error) {
	return &provider.SearchPage{}, nil
}
func (f *fakeSubtitleSource) Download(context.Context, string) (*provider.DownloadedFile, error) {
	return &provider.DownloadedFile{}, nil
}

func TestListSubtitleProvidersCapabilities(t *testing.T) {
	svc := &Service{providers: provider.NewRegistry()}
	svc.providers.Register(&fakeSubtitleSource{id: "assrt", name: "Assrt", enabled: true})
	list := svc.ListSubtitleProviders()
	if len(list) != 1 || list[0].ID != "assrt" || list[0].Name != "Assrt" || !list[0].Enabled {
		t.Fatalf("unexpected providers: %+v", list)
	}
	if len(list[0].Capabilities) != 2 || list[0].Capabilities[0] != "search" || list[0].Capabilities[1] != "download" {
		t.Fatalf("unexpected capabilities: %+v", list[0].Capabilities)
	}
}

type fakeSeasonPackSource struct {
	fakeSubtitleSource
}

func (f *fakeSeasonPackSource) SearchSeasonPacks(context.Context, string, int, int) (*provider.SearchPage, error) {
	return &provider.SearchPage{Items: []provider.SearchResult{
		{SID: "1", Title: "single", FileCount: 1, Installable: true},
		{SID: "2", Title: "pack", FileCount: 12, PackCandidate: true, Installable: true},
	}}, nil
}

func TestListSubtitleProvidersBasicCapabilities(t *testing.T) {
	svc := &Service{providers: provider.NewRegistry()}
	svc.providers.Register(&fakeSeasonPackSource{fakeSubtitleSource{id: "assrt", name: "ASSRT", enabled: true}})
	list := svc.ListSubtitleProviders()
	if len(list) != 1 || len(list[0].Capabilities) != 3 || list[0].Capabilities[2] != provider.CapabilitySeasonPacks {
		t.Fatalf("expected season_packs capability: %+v", list)
	}
}

func TestSortPackCandidatesFirst(t *testing.T) {
	items := []provider.SearchResult{
		{SID: "single", Title: "单集", Langs: []string{"双语"}},
		{SID: "pack", Title: "合集", PackCandidate: true, FileCount: 12},
		{SID: "multi", Title: "多文件", FileCount: 3},
	}
	sortPackCandidatesFirst(items)
	if items[0].SID != "pack" || items[1].SID != "multi" || items[2].SID != "single" {
		t.Fatalf("unexpected order: %+v", items)
	}
}

func TestResolveSubtitleProviderUnknownAndDisabled(t *testing.T) {
	svc := &Service{providers: provider.NewRegistry()}
	if _, err := svc.resolveEnabledSubtitleProvider("missing"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown provider: %v", err)
	}
	svc.providers.Register(&fakeSubtitleSource{id: "assrt", name: "Assrt", enabled: false})
	if _, err := svc.resolveEnabledSubtitleProvider("ASSRT"); !errors.Is(err, ErrProviderDisabled) {
		t.Fatalf("disabled provider: %v", err)
	}
}

func TestMapProviderErrorSharedCategories(t *testing.T) {
	if mapProviderError(provider.ErrDisabled) != ErrProviderDisabled {
		t.Fatal("disabled mapping")
	}
	if err := mapProviderError(provider.ErrRateLimited); !errors.Is(err, ErrBadRequest) {
		t.Fatalf("rate limited should map to bad request, got %v", err)
	}
	if err := mapProviderError(provider.ErrUnauthorized); !errors.Is(err, ErrBadRequest) {
		t.Fatalf("unauthorized should map to bad request, got %v", err)
	}
	if err := mapProviderError(provider.ErrNotFound); !errors.Is(err, ErrNotFound) {
		t.Fatalf("not found should map to not found, got %v", err)
	}
	if err := mapProviderError(provider.ErrNotInstallable); !errors.Is(err, ErrInvalidFileType) {
		t.Fatalf("not installable should map to invalid file type, got %v", err)
	}
	msgErr := &provider.MessageError{Category: provider.ErrVerificationRequired, Message: "请完成验证"}
	mapped := mapProviderError(msgErr)
	if !errors.Is(mapped, ErrBadRequest) {
		t.Fatalf("verification should map to bad request, got %v", mapped)
	}
	if mapped.Error() != "bad request: 请完成验证" {
		t.Fatalf("message not preserved: %q", mapped.Error())
	}
}

func TestBuildProviderSourceDetail(t *testing.T) {
	resolved := &provider.ResolvedSubtitle{FileName: "movie.zh.srt"}
	got := buildProviderSourceDetail("assrt", "abc", resolved, "https://assrt.net/x/abc")
	want := "assrt:abc:movie.zh.srt\nhttps://assrt.net/x/abc"
	if got != want {
		t.Fatalf("got %q want %q", got, want)
	}
}

func TestSearchLanguageRankingPreservesTies(t *testing.T) {
	items := []provider.SearchResult{
		{SID: "first", Langs: []string{"简体"}},
		{SID: "second", Langs: []string{"简体"}},
		{SID: "dual", Langs: []string{"双语"}},
	}
	sortSearchResultsByScore(items, searchResultLanguageScore)
	if items[0].SID != "dual" || items[1].SID != "first" || items[2].SID != "second" {
		t.Fatalf("unexpected ranking: %+v", items)
	}
}
