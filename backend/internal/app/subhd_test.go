package app

import (
	"errors"
	"testing"

	"subtitle-ui/backend/internal/archive"
	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/episode"
	"subtitle-ui/backend/internal/provider"
	"subtitle-ui/backend/internal/provider/subhd"
)

func TestBuildProviderQuery(t *testing.T) {
	q := buildProviderQuery(domain.Video{
		Title:         "沙丘2",
		OriginalTitle: "Dune: Part Two",
		Year:          "2024",
		FileName:      "Dune.Part.Two.2024.mkv",
	})
	if q != "Dune: Part Two 2024" {
		t.Fatalf("got %q", q)
	}

	q = buildProviderQuery(domain.Video{
		MediaType:   domain.MediaTypeTV,
		Title:       "Platform Zero",
		SeriesTitle: "Daredevil",
		FileName:    "Show.S01E05.mkv",
	})
	if q != "Daredevil S01E05" {
		t.Fatalf("tv got %q", q)
	}
}

func TestBuildProviderQueryParsesAlternateEpisodeFormat(t *testing.T) {
	video := domain.Video{MediaType: domain.MediaTypeTV, SeriesTitle: "Show", FileName: "Show.1x02.mkv"}
	if query := buildProviderQuery(video); query != "Show S01E02" {
		t.Fatalf("unexpected query %q", query)
	}
}

func TestBuildSubHDSeasonQuery(t *testing.T) {
	q := BuildSubHDSeasonQuery(domain.Video{
		MediaType:           domain.MediaTypeTV,
		SeriesOriginalTitle: "Daredevil",
		FileName:            "Show.S01E05.mkv",
	}, 1)
	if q != "Daredevil S01" {
		t.Fatalf("got %q", q)
	}
}

func TestBuildSubHDSourceDetail(t *testing.T) {
	detail := buildProviderSourceDetail(provider.IDSubHD, "abc123", &subhd.ResolvedSubtitle{
		FileName: "movie.zh.srt",
		URL:      "https://cdn.example.com/file.srt?token=1",
	}, "https://subhd.tv/a/abc123")
	want := "subhd:abc123:movie.zh.srt\nhttps://subhd.tv/a/abc123"
	if detail != want {
		t.Fatalf("got %q want %q", detail, want)
	}
	if got := buildProviderSourceDetail(provider.IDSubHD, "sid", &subhd.ResolvedSubtitle{FileName: "a.srt"}, ""); got != "subhd:sid:a.srt" {
		t.Fatalf("no url: %q", got)
	}
}

func TestParseSeasonEpisodeNumbers(t *testing.T) {
	se := episode.Parse("Show.S01E05.chs.srt", 0)
	if se == nil || se.Season != 1 || se.Episode != 5 {
		t.Fatalf("got %+v", se)
	}
	se = episode.Parse("Show.1x02.ass", 0)
	if se == nil || se.Season != 1 || se.Episode != 2 {
		t.Fatalf("got %+v", se)
	}

	// Episode-only needs default season.
	if se = episode.Parse("01.srt", 1); se == nil || se.Season != 1 || se.Episode != 1 {
		t.Fatalf("bare 01.srt: got %+v", se)
	}
	if se = episode.Parse("E02.ass", 2); se == nil || se.Season != 2 || se.Episode != 2 {
		t.Fatalf("E02: got %+v", se)
	}
	if se = episode.Parse("第03集.srt", 1); se == nil || se.Season != 1 || se.Episode != 3 {
		t.Fatalf("chinese ep: got %+v", se)
	}
	if se = episode.Parse("01.chs.srt", 1); se == nil || se.Season != 1 || se.Episode != 1 {
		t.Fatalf("01.chs: got %+v", se)
	}
	if se = episode.Parse("S01/02/xxx.srt", 0); se == nil || se.Season != 1 || se.Episode != 2 {
		t.Fatalf("path season+bare ep: got %+v", se)
	}
	// Explicit other season must not be rewritten by defaultSeason.
	if se = episode.Parse("Show.S02E01.srt", 1); se == nil || se.Season != 2 || se.Episode != 1 {
		t.Fatalf("explicit S02: got %+v", se)
	}
	// Without default season, bare numbers do not match.
	if se = episode.Parse("01.srt", 0); se != nil {
		t.Fatalf("bare without default should be nil, got %+v", se)
	}
}

func TestPickDoubanIDFromSearch(t *testing.T) {
	items := []subhd.SearchResult{
		{DoubanID: "111", Title: "Other", Version: "S02E01"},
		{DoubanID: "35908203", Title: "夜魔侠：重生 第一季", Version: "S01E01"},
		{DoubanID: "35908203", Title: "夜魔侠：重生 第一季", Version: "S01E02"},
	}
	id := pickDoubanIDFromSearch(items, "Daredevil S01", 1)
	if id != "35908203" {
		t.Fatalf("got %q", id)
	}
}

func TestScoreSubHDSeasonPack(t *testing.T) {
	pack := subhd.SearchResult{
		Installable: true,
		Title:       "Daredevil",
		Version:     "S01 合集 简体",
		Langs:       []string{"简体"},
		Format:      "",
	}
	ep := subhd.SearchResult{
		Installable: true,
		Title:       "Daredevil",
		Version:     "S01E05",
		Langs:       []string{"英语"},
		Format:      "SRT",
	}
	if ScoreSubHDSeasonPack(pack, 1) <= ScoreSubHDSeasonPack(ep, 1) {
		t.Fatalf("pack should score higher")
	}
}

func TestSuggestSeasonPackMappings(t *testing.T) {
	videos := []domain.Video{
		{ID: "v1", FileName: "Show.S01E01.mkv", Path: "/a/1.mkv"},
		{ID: "v2", FileName: "Show.S01E02.mkv", Path: "/a/2.mkv"},
	}
	entries := []archive.Entry{
		{Path: "S01E01.chs.srt", FileName: "S01E01.chs.srt", Size: 10},
		{Path: "S01E01.eng.srt", FileName: "S01E01.eng.srt", Size: 10},
		{Path: "S01E02.chs.srt", FileName: "S01E02.chs.srt", Size: 10},
	}
	suggested, _ := suggestSeasonPackMappings(videos, entries, "simplified", "any", "zh", false, 0)
	if len(suggested) != 2 {
		t.Fatalf("want 2 mappings, got %+v", suggested)
	}
	byVideo := map[string]string{}
	for _, m := range suggested {
		byVideo[m.VideoID] = m.ArchiveEntry
	}
	if byVideo["v1"] != "S01E01.chs.srt" {
		t.Fatalf("v1 entry %q", byVideo["v1"])
	}
	if byVideo["v2"] != "S01E02.chs.srt" {
		t.Fatalf("v2 entry %q", byVideo["v2"])
	}
}

func TestSuggestSeasonPackMappingsBareEpisodes(t *testing.T) {
	videos := []domain.Video{
		{ID: "v1", FileName: "Show.S01E01.mkv", Path: "/a/1.mkv"},
		{ID: "v2", FileName: "Show.S01E02.mkv", Path: "/a/2.mkv"},
		{ID: "v3", FileName: "Show.S01E03.mkv", Path: "/a/3.mkv"},
		{ID: "v4", FileName: "Show.S02E01.mkv", Path: "/b/1.mkv"},
	}
	entries := []archive.Entry{
		{Path: "01.srt", FileName: "01.srt", Size: 10},
		{Path: "02.srt", FileName: "02.srt", Size: 10},
		{Path: "03.srt", FileName: "03.srt", Size: 10},
		{Path: "S02E01.srt", FileName: "S02E01.srt", Size: 10},
	}
	suggested, _ := suggestSeasonPackMappings(videos, entries, "any", "any", "zh", false, 1)
	if len(suggested) != 3 {
		t.Fatalf("want 3 S01 mappings, got %+v", suggested)
	}
	byVideo := map[string]string{}
	for _, m := range suggested {
		byVideo[m.VideoID] = m.ArchiveEntry
	}
	if byVideo["v1"] != "01.srt" || byVideo["v2"] != "02.srt" || byVideo["v3"] != "03.srt" {
		t.Fatalf("unexpected mappings %+v", byVideo)
	}
	if _, ok := byVideo["v4"]; ok {
		t.Fatalf("S02 video should not map when season=1: %+v", byVideo)
	}
}

func TestSuggestSeasonPackMappingsSkipExisting(t *testing.T) {
	videos := []domain.Video{
		{
			ID:       "v1",
			FileName: "Show.S01E01.mkv",
			Path:     "/a/1.mkv",
			Subtitles: []domain.Subtitle{
				{Language: "zh&en"},
			},
		},
		{
			ID:       "v2",
			FileName: "Show.S01E02.mkv",
			Path:     "/a/2.mkv",
			Subtitles: []domain.Subtitle{
				{Language: "zh"},
			},
		},
		{
			ID:        "v3",
			FileName:  "Show.S01E03.mkv",
			Path:      "/a/3.mkv",
			Subtitles: nil,
		},
	}
	entries := []archive.Entry{
		{Path: "S01E01.chs&eng.ass", FileName: "S01E01.chs&eng.ass", Size: 10},
		{Path: "S01E02.chs.srt", FileName: "S01E02.chs.srt", Size: 10},
		{Path: "S01E03.chs.srt", FileName: "S01E03.chs.srt", Size: 10},
	}
	suggested, _ := suggestSeasonPackMappings(videos, entries, "any", "any", "", true, 1)
	byVideo := map[string]SubHDSeasonSuggestedMapping{}
	for _, m := range suggested {
		byVideo[m.VideoID] = m
	}
	if !byVideo["v1"].Skipped || byVideo["v1"].Reason == "" {
		t.Fatalf("v1 should skip bilingual existing: %+v", byVideo["v1"])
	}
	if !byVideo["v2"].Skipped {
		t.Fatalf("v2 mono install should skip when already has tracks: %+v", byVideo["v2"])
	}
	if byVideo["v3"].Skipped || byVideo["v3"].ArchiveEntry != "S01E03.chs.srt" {
		t.Fatalf("v3 should map: %+v", byVideo["v3"])
	}
}

func TestChoosePreferredArchiveEntryBilingualFallback(t *testing.T) {
	entries := []archive.Entry{
		{Path: "S01E01.chs.srt", FileName: "S01E01.chs.srt"},
		{Path: "S01E01.eng.srt", FileName: "S01E01.eng.srt"},
	}
	chosen := choosePreferredArchiveEntry(entries, "bilingual", "any")
	if chosen.Path != "S01E01.chs.srt" {
		t.Fatalf("bilingual pref should fall back to simplified, got %q", chosen.Path)
	}
}

func TestMapSubHDError(t *testing.T) {
	for _, providerErr := range []error{
		subhd.ErrWechatVerificationRequired,
		subhd.ErrTurnstileRequired,
		subhd.ErrDailyLimitReached,
	} {
		mapped := mapProviderError(providerErr)
		if !errors.Is(mapped, ErrBadRequest) {
			t.Fatalf("%v should map to bad request, got %v", providerErr, mapped)
		}
	}
}

func TestResolvedSubtitleLabel(t *testing.T) {
	tests := []struct {
		name string
		file string
		src  string
		want string
	}{
		{name: "chs only", file: "Show.S01E01.chs.srt", want: "zh"},
		{name: "eng only", file: "Show.S01E01.eng.srt", want: "en"},
		{name: "bilingual tokens", file: "Show.S01E01.chs&eng.ass", want: "zh&en"},
		{name: "chinese chars", file: "官方字幕 简体.srt", want: "zh"},
		{name: "bilingual chinese", file: "双语 简体 英语.ass", want: "zh&en"},
		{name: "unknown defaults zh not subhd", file: "pack.srt", src: "archive.zip", want: "zh"},
		{name: "en not false-positive in episode", file: "Show.S01E01.chs.srt", src: "season.pack", want: "zh"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := resolvedSubtitleLabel(&provider.ResolvedSubtitle{FileName: tt.file, Source: tt.src}, "")
			if got != tt.want {
				t.Fatalf("got %q want %q", got, tt.want)
			}
		})
	}
	if got := resolvedSubtitleLabel(&provider.ResolvedSubtitle{FileName: "movie.chs.srt"}, "en"); got != "en" {
		t.Fatalf("explicit label got %q", got)
	}
}

func TestPackMappingsUseVideoSeasonNotRequestedSeason(t *testing.T) {
	season, episodeNumber := 2, 3
	videos := []domain.Video{
		{ID: "first", FileName: "02.mkv", Directory: "/Show/Season 1"},
		{ID: "unknown", FileName: "02.mkv", Directory: "/Show"},
		{ID: "from-nfo", FileName: "S01E02.mkv", Season: &season, Episode: &episodeNumber},
	}
	entries := []archive.Entry{{Path: "02.srt", FileName: "02.srt"}, {Path: "03.srt", FileName: "03.srt"}}
	mappings, _ := suggestSeasonPackMappings(videos, entries, "any", "any", "", false, 2)
	if len(mappings) != 1 || mappings[0].VideoID != "from-nfo" || mappings[0].ArchiveEntry != "03.srt" {
		t.Fatalf("wrong scope: %+v", mappings)
	}
}

func TestArchiveEntryPreferenceOrder(t *testing.T) {
	entries := []archive.Entry{
		{Path: "b.chs.srt", FileName: "b.chs.srt"},
		{Path: "a.eng.srt", FileName: "a.eng.srt"},
		{Path: "z.chs&eng.ASS", FileName: "z.chs&eng.ASS"},
	}
	for _, tc := range []struct{ language, format, want string }{
		{"any", "any", "z.chs&eng.ASS"},
		{"any", ".srt", "a.eng.srt"},
		{"bilingual", ".srt", "b.chs.srt"},
		{"english", ".ass", "z.chs&eng.ASS"},
		{"english", ".vtt", "a.eng.srt"},
	} {
		if got := choosePreferredArchiveEntry(entries, tc.language, tc.format); got.Path != tc.want {
			t.Errorf("%s %s: got %q, want %q", tc.language, tc.format, got.Path, tc.want)
		}
	}
}

func TestSeasonPackPrefersFirstVideoByPath(t *testing.T) {
	videos := []domain.Video{
		{ID: "z", FileName: "S01E01.mkv", Path: "/z/S01E01.mkv"},
		{ID: "a", FileName: "S01E01.mkv", Path: "/a/S01E01.mkv"},
	}
	entries := []archive.Entry{{Path: "01.srt", FileName: "01.srt"}}
	got, _ := suggestSeasonPackMappings(videos, entries, "any", "any", "", false, 1)
	if len(got) != 1 || got[0].VideoID != "a" {
		t.Fatalf("unexpected mapping: %+v", got)
	}
}
