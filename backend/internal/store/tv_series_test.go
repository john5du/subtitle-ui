package store

import (
	"path/filepath"
	"testing"
	"time"

	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/textsort"
)

func TestListTVSeriesPageSortFilterAndPagination(t *testing.T) {
	st, err := Open(TestDSN(t))
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	defer func() { _ = st.Close() }()

	now := time.Now().UTC()
	tvRoot := filepath.Join(t.TempDir(), "tv")
	series := []struct {
		id, folder, title, year string
		updated                 time.Time
		subs                    int
	}{
		{id: "A1", folder: "Alpha", title: "Alpha", year: "2022", updated: now.Add(-2 * time.Hour), subs: 1},
		{id: "B1", folder: "Bravo", title: "Bravo", year: "2021", updated: now.Add(-time.Hour), subs: 0},
		{id: "C1", folder: "Charlie", title: "Charlie", year: "2020", updated: now, subs: 2},
	}
	videos := make([]domain.Video, 0, len(series))
	for _, item := range series {
		dir := filepath.Join(tvRoot, item.folder, "Season 1")
		video := domain.Video{
			ID:                 item.id,
			Path:               filepath.Join(dir, item.folder+" S01E01.mkv"),
			Directory:          dir,
			FileName:           item.folder + " S01E01.mkv",
			Title:              "E1",
			Year:               item.year,
			MediaType:          domain.MediaTypeTV,
			SeriesTitle:        item.title,
			SeriesKey:          filepath.ToSlash(filepath.Join(tvRoot, item.folder)),
			SeriesPath:         filepath.Join(tvRoot, item.folder),
			SeriesTitleSortKey: textsort.SortKey(item.title),
			UpdatedAt:          item.updated,
			PosterPath:         filepath.Join(tvRoot, item.folder, "poster.jpg"),
		}
		video.SeriesKey = "key-" + item.folder
		for i := 0; i < item.subs; i++ {
			video.Subtitles = append(video.Subtitles, domain.Subtitle{
				ID:       item.id + "-S" + string(rune('1'+i)),
				Path:     filepath.Join(dir, item.folder+".zh.srt"),
				FileName: item.folder + ".zh.srt",
				Language: "zh",
				Format:   "srt",
				Size:     12,
				ModTime:  item.updated,
			})
		}
		videos = append(videos, video)
	}
	if err := st.SaveScanResult(videos, now, now.Add(time.Second), "", nil); err != nil {
		t.Fatalf("save scan: %v", err)
	}

	page, total, err := st.ListTVSeriesPage("", 1, 2, "year", "desc")
	if err != nil {
		t.Fatalf("list page: %v", err)
	}
	if total != 3 {
		t.Fatalf("total=%d want 3", total)
	}
	if len(page) != 2 {
		t.Fatalf("page len=%d want 2", len(page))
	}
	if page[0].Title != "Alpha" || page[1].Title != "Bravo" {
		t.Fatalf("year desc page1=%v", titles(page))
	}
	page2, _, err := st.ListTVSeriesPage("", 2, 2, "year", "desc")
	if err != nil {
		t.Fatalf("list page2: %v", err)
	}
	if len(page2) != 1 || page2[0].Title != "Charlie" {
		t.Fatalf("year desc page2=%v", titles(page2))
	}

	byCount, _, err := st.ListTVSeriesPage("", 1, 10, "noSubtitleCount", "desc")
	if err != nil {
		t.Fatalf("list noSubtitleCount: %v", err)
	}
	if len(byCount) != 3 || byCount[0].Title != "Bravo" {
		t.Fatalf("noSubtitleCount desc=%v", titles(byCount))
	}

	filtered, filteredTotal, err := st.ListTVSeriesPage("char", 1, 10, "title", "asc")
	if err != nil {
		t.Fatalf("filter: %v", err)
	}
	if filteredTotal != 1 || len(filtered) != 1 || filtered[0].Title != "Charlie" {
		t.Fatalf("filter char: total=%d items=%v", filteredTotal, titles(filtered))
	}
}

func TestListTVSeriesPageUsesLatestNonEmptyTitleAndMatchingSortKey(t *testing.T) {
	st, err := Open(TestDSN(t))
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	defer func() { _ = st.Close() }()

	now := time.Now().UTC()
	root := filepath.Join(t.TempDir(), "tv")
	showDir := filepath.Join(root, "Show", "Season 1")
	mikeDir := filepath.Join(root, "Mike", "Season 1")
	videos := []domain.Video{
		{
			ID:                 "OLD",
			Path:               filepath.Join(showDir, "Show S01E01.mkv"),
			Directory:          showDir,
			FileName:           "Show S01E01.mkv",
			Title:              "E1",
			MediaType:          domain.MediaTypeTV,
			SeriesTitle:        "Zebra",
			SeriesKey:          "key-show",
			SeriesPath:         filepath.Join(root, "Show"),
			SeriesTitleSortKey: textsort.SortKey("Zebra"),
			UpdatedAt:          now.Add(-time.Hour),
		},
		{
			ID:                 "NEW",
			Path:               filepath.Join(showDir, "Show S01E02.mkv"),
			Directory:          showDir,
			FileName:           "Show S01E02.mkv",
			Title:              "E2",
			MediaType:          domain.MediaTypeTV,
			SeriesTitle:        "Alpha",
			SeriesKey:          "key-show",
			SeriesPath:         filepath.Join(root, "Show"),
			SeriesTitleSortKey: textsort.SortKey("Alpha"),
			UpdatedAt:          now,
		},
		{
			ID:                 "MIKE",
			Path:               filepath.Join(mikeDir, "Mike S01E01.mkv"),
			Directory:          mikeDir,
			FileName:           "Mike S01E01.mkv",
			Title:              "E1",
			MediaType:          domain.MediaTypeTV,
			SeriesTitle:        "Mike",
			SeriesKey:          "key-mike",
			SeriesPath:         filepath.Join(root, "Mike"),
			SeriesTitleSortKey: textsort.SortKey("Mike"),
			UpdatedAt:          now,
		},
	}
	if err := st.SaveScanResult(videos, now, now.Add(time.Second), "", nil); err != nil {
		t.Fatalf("save scan: %v", err)
	}

	page, total, err := st.ListTVSeriesPage("", 1, 10, "title", "asc")
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if total != 2 {
		t.Fatalf("total=%d want 2", total)
	}
	if len(page) != 2 || page[0].Title != "Alpha" || page[1].Title != "Mike" {
		t.Fatalf("title asc=%v", titles(page))
	}
}

func TestTVSeriesSummaryTracksSubtitlesAndDeletion(t *testing.T) {
	st, err := Open(TestDSN(t))
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	defer func() { _ = st.Close() }()

	now := time.Now().UTC()
	root := filepath.Join(t.TempDir(), "tv")
	dir := filepath.Join(root, "Show", "Season 1")
	video := domain.Video{
		ID:                 "E1",
		Path:               filepath.Join(dir, "Show S01E01.mkv"),
		Directory:          dir,
		FileName:           "Show S01E01.mkv",
		Title:              "Pilot",
		Year:               "2024",
		MediaType:          domain.MediaTypeTV,
		SeriesTitle:        "Show",
		SeriesKey:          "key-show",
		SeriesPath:         filepath.Join(root, "Show"),
		SeriesTitleSortKey: textsort.SortKey("Show"),
		UpdatedAt:          now,
	}
	if err := st.SaveScanResult([]domain.Video{video}, now, now.Add(time.Second), "", nil); err != nil {
		t.Fatalf("save scan: %v", err)
	}
	page, total, err := st.ListTVSeriesPage("", 1, 10, "title", "asc")
	if err != nil {
		t.Fatalf("list: %v", err)
	}
	if total != 1 || len(page) != 1 || page[0].NoSubtitleCount != 1 || page[0].VideoCount != 1 {
		t.Fatalf("expected one series missing subtitles, total=%d page=%+v", total, page)
	}

	if err := st.UpdateVideoSubtitles(video.ID, []domain.Subtitle{{
		ID:       "sub-1",
		Path:     filepath.Join(dir, "Show S01E01.zh.srt"),
		FileName: "Show S01E01.zh.srt",
		Language: "zh",
		Format:   "srt",
		Size:     8,
		ModTime:  now,
	}}, now.Add(time.Minute)); err != nil {
		t.Fatalf("update subtitles: %v", err)
	}
	page, _, err = st.ListTVSeriesPage("", 1, 10, "title", "asc")
	if err != nil {
		t.Fatalf("list after subtitle: %v", err)
	}
	if len(page) != 1 || page[0].NoSubtitleCount != 0 {
		t.Fatalf("expected subtitle count to clear, page=%+v", page)
	}

	if err := st.SaveScanResult(nil, now, now.Add(2*time.Second), "", nil); err != nil {
		t.Fatalf("delete scan: %v", err)
	}
	page, total, err = st.ListTVSeriesPage("", 1, 10, "title", "asc")
	if err != nil {
		t.Fatalf("list after delete: %v", err)
	}
	if total != 0 || len(page) != 0 {
		t.Fatalf("expected series row removed, total=%d page=%+v", total, page)
	}
}

func TestListTVSeriesPageSortByLatestAirDate(t *testing.T) {
	st, err := Open(TestDSN(t))
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	defer func() { _ = st.Close() }()

	now := time.Now().UTC()
	root := filepath.Join(t.TempDir(), "tv")
	type episode struct {
		id, folder, title, airDate string
	}
	episodes := []episode{
		{id: "A1", folder: "Alpha", title: "Alpha", airDate: "2024-01-05"},
		{id: "A2", folder: "Alpha", title: "Alpha", airDate: "2024-06-20"},
		{id: "B1", folder: "Bravo", title: "Bravo", airDate: "2024-03-10"},
		{id: "C1", folder: "Charlie", title: "Charlie"},
	}
	videos := make([]domain.Video, 0, len(episodes))
	for _, item := range episodes {
		dir := filepath.Join(root, item.folder, "Season 1")
		videos = append(videos, domain.Video{
			ID:                 item.id,
			Path:               filepath.Join(dir, item.id+".mkv"),
			Directory:          dir,
			FileName:           item.id + ".mkv",
			Title:              "E",
			ReleaseDate:        item.airDate,
			MediaType:          domain.MediaTypeTV,
			SeriesTitle:        item.title,
			SeriesKey:          "key-" + item.folder,
			SeriesPath:         filepath.Join(root, item.folder),
			SeriesTitleSortKey: textsort.SortKey(item.title),
			UpdatedAt:          now,
		})
	}
	if err := st.SaveScanResult(videos, now, now.Add(time.Second), "", nil); err != nil {
		t.Fatalf("save scan: %v", err)
	}

	desc, _, err := st.ListTVSeriesPage("", 1, 10, "airDate", "desc")
	if err != nil {
		t.Fatalf("list airDate desc: %v", err)
	}
	if got := titles(desc); !equalStrings(got, []string{"Alpha", "Bravo", "Charlie"}) {
		t.Fatalf("airDate desc=%v", got)
	}
	if desc[0].LatestAirDate != "2024-06-20" {
		t.Fatalf("Alpha latestAirDate=%q", desc[0].LatestAirDate)
	}
	if desc[2].LatestAirDate != "" {
		t.Fatalf("Charlie latestAirDate=%q want empty", desc[2].LatestAirDate)
	}

	asc, _, err := st.ListTVSeriesPage("", 1, 10, "airDate", "asc")
	if err != nil {
		t.Fatalf("list airDate asc: %v", err)
	}
	if got := titles(asc); !equalStrings(got, []string{"Bravo", "Alpha", "Charlie"}) {
		t.Fatalf("airDate asc=%v", got)
	}
}

func titles(items []domain.TVSeriesSummary) []string {
	out := make([]string, 0, len(items))
	for _, item := range items {
		out = append(out, item.Title)
	}
	return out
}
