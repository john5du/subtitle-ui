package app

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"subtitle-ui/backend/internal/config"
	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/store"
)

func TestTVSeriesSummariesUseSeriesNFOForSearchAndExternalIDs(t *testing.T) {
	base := t.TempDir()
	movieRoot := filepath.Join(base, "movies")
	tvRoot := filepath.Join(base, "tv")
	if err := os.MkdirAll(movieRoot, 0o755); err != nil {
		t.Fatalf("mkdir movie root: %v", err)
	}

	episodeDir := filepath.Join(tvRoot, "Daredevil - Born Again", "Season 1")
	if err := os.MkdirAll(episodeDir, 0o755); err != nil {
		t.Fatalf("mkdir episode dir: %v", err)
	}
	episodePath := filepath.Join(episodeDir, "Afterlight Station S01E01.mkv")
	if err := os.WriteFile(episodePath, []byte("video"), 0o644); err != nil {
		t.Fatalf("write episode: %v", err)
	}
	episodeNFO := `<episodedetails><title>Platform Zero</title><originaltitle>Platform Zero Original</originaltitle><year>2025</year></episodedetails>`
	if err := os.WriteFile(filepath.Join(episodeDir, "Afterlight Station S01E01.nfo"), []byte(episodeNFO), 0o644); err != nil {
		t.Fatalf("write episode nfo: %v", err)
	}
	seriesNFO := `<tvshow><title>夜魔侠：重生</title><originaltitle>Daredevil: Born Again</originaltitle><year>2025</year><imdb_id>tt18923754</imdb_id><tmdbid>202555</tmdbid></tvshow>`
	if err := os.WriteFile(filepath.Join(tvRoot, "Daredevil - Born Again", "tvshow.nfo"), []byte(seriesNFO), 0o644); err != nil {
		t.Fatalf("write series nfo: %v", err)
	}

	svc, err := NewService(config.Config{
		MovieMediaRoot: movieRoot,
		TVMediaRoot:    tvRoot,
		DatabaseURL:    store.TestDSN(t),
	})
	if err != nil {
		t.Fatalf("new service: %v", err)
	}
	defer func() {
		_ = svc.Close()
	}()

	status := svc.RunFileScan(context.Background(), nil, nil)
	if status.Error != "" {
		t.Fatalf("scan status error: %s", status.Error)
	}

	tvVideos := mustListVideosPage(t, svc, domain.MediaTypeTV, 20)
	if len(tvVideos.Items) != 1 {
		t.Fatalf("expected 1 tv episode, got %d", len(tvVideos.Items))
	}
	if tvVideos.Items[0].Title != "Platform Zero" {
		t.Fatalf("expected episode title, got %q", tvVideos.Items[0].Title)
	}
	if tvVideos.Items[0].SeriesTitle != "夜魔侠：重生" || tvVideos.Items[0].SeriesOriginalTitle != "Daredevil: Born Again" {
		t.Fatalf("unexpected stored series titles: %+v", tvVideos.Items[0])
	}
	if tvVideos.Items[0].SeriesImdbID != "tt18923754" || tvVideos.Items[0].SeriesTmdbID != "202555" {
		t.Fatalf("unexpected stored series ids: %+v", tvVideos.Items[0])
	}

	chinese, err := svc.ListTVSeriesPage("夜魔侠", 1, 20, "", "")
	if err != nil {
		t.Fatalf("list chinese series: %v", err)
	}
	if chinese.Total != 1 || len(chinese.Items) != 1 {
		t.Fatalf("expected Chinese query to find series, total=%d items=%+v", chinese.Total, chinese.Items)
	}
	english, err := svc.ListTVSeriesPage("Daredevil", 1, 20, "", "")
	if err != nil {
		t.Fatalf("list english series: %v", err)
	}
	if english.Total != 1 || len(english.Items) != 1 {
		t.Fatalf("expected English query to find series, total=%d items=%+v", english.Total, english.Items)
	}

	row := chinese.Items[0]
	if row.Title != "夜魔侠：重生" || row.OriginalTitle != "Daredevil: Born Again" {
		t.Fatalf("unexpected series summary titles: %+v", row)
	}
	if row.ImdbID != "tt18923754" || row.TmdbID != "202555" {
		t.Fatalf("unexpected series summary ids: %+v", row)
	}
}

func TestTVSeriesScopeAndScannedEpisodes(t *testing.T) {
	base := t.TempDir()
	svc, movie := newMovieServiceFixture(t, base, "")
	defer svc.Close()
	root := filepath.Join(base, "tv")
	show := filepath.Join(root, "庆余年_%")
	write := func(path, data string) {
		t.Helper()
		if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(data), 0644); err != nil {
			t.Fatal(err)
		}
	}
	for _, dir := range []string{show, show + " 第二季", filepath.Join(root, "庆余年AB")} {
		write(filepath.Join(dir, "tvshow.nfo"), "<tvshow><title>Show</title></tvshow>")
		write(filepath.Join(dir, "Season 1", "02.mkv"), "v")
		write(filepath.Join(dir, "Season 1", "02.en.srt"), "s")
	}
	for _, file := range []string{"Season 1/S01E01.mkv", "Season 1/第03集.mkv", "Season 2/04.mkv", "Season 10/01.mkv", "Season 1/S01E06.mkv", "extras/05.mkv"} {
		write(filepath.Join(show, file), "v")
	}
	nfo := filepath.Join(show, "Season 1/S01E06.nfo")
	write(filepath.Join(root, "S01E01.mkv"), "v")
	write(filepath.Join(root, "S01E01.nfo"), sampleNFO("Root show", "2025"))
	write(nfo, "<episodedetails><season>0</season><episode>7</episode></episodedetails>")
	// A TV-only scan must not discover changes in the movie library.
	if err := os.Remove(movie.Path); err != nil {
		t.Fatal(err)
	}
	if status := svc.RunFileScan(t.Context(), nil, []string{root}); status.Error != "" {
		t.Fatal(status.Error)
	}
	mustGetVideo(t, svc, movie.ID)
	rootPage, err := svc.ListSeriesVideosPage("", root, root, 1, 20, "", "")
	if err != nil || rootPage.Total != 1 || len(rootPage.Items) != 1 || rootPage.Items[0].Directory != root {
		t.Fatalf("root-level series escaped its scope: %+v %v", rootPage, err)
	}
	page, err := svc.ListVideosPage("", "tv", show+"/", 1, 2, "", "")
	if err != nil || len(page.Items) != 2 || page.Total != 7 {
		t.Fatalf("page=%+v err=%v", page, err)
	}
	narrow, err := svc.ListVideosPage("", "tv", filepath.Join(show, "Season 1"), 1, 20, "", "")
	if err != nil || narrow.Total != 4 {
		t.Fatalf("directory filter: %+v %v", narrow, err)
	}
	meta, videos, err := svc.resolveTVSeriesLocal(show, "")
	if err != nil || len(videos) != 7 {
		t.Fatalf("show=%+v err=%v", videos, err)
	}
	for season, want := range map[int][]int{0: {7}, 1: {1, 2, 3}, 2: {4}, 10: {1}} {
		got := localEpisodeNumbers(videos, season)
		if len(got) != len(want) {
			t.Fatalf("season %d got %v want %v", season, got, want)
		}
		for _, ep := range want {
			if _, ok := got[ep]; !ok {
				t.Fatalf("season %d missing %d", season, ep)
			}
		}
	}
	if _, _, err := svc.resolveTVSeriesLocal(show+" 第二季", meta.Key); err == nil {
		t.Fatal("mismatched series selectors should fail")
	}
	matches, err := svc.listSeasonVideos("", meta.Key, 1)
	if err != nil || len(matches) != 3 {
		t.Fatalf("normalize scope=%+v err=%v", matches, err)
	}
	var subtitles int
	for _, v := range matches {
		subtitles += len(v.Subtitles)
	}
	if subtitles != 1 {
		t.Fatalf("unexpected matching subtitles: %d", subtitles)
	}
	special, err := svc.listSeasonVideos(show, meta.Key, 0)
	if err != nil || len(special) != 1 {
		t.Fatalf("specials: %+v %v", special, err)
	}
	v := mustGetVideo(t, svc, special[0].ID)
	if v.Season == nil || *v.Season != 0 || v.Episode == nil || *v.Episode != 7 {
		t.Fatalf("persisted special: %+v", v)
	}
	write(nfo, "<episodedetails><season>2</season><episode>12</episode></episodedetails>")
	if status := svc.RunFileScan(t.Context(), nil, []string{show}); status.Error != "" {
		t.Fatal(status.Error)
	}
	v = mustGetVideo(t, svc, v.ID)
	if v.Season == nil || *v.Season != 2 || v.Episode == nil || *v.Episode != 12 {
		t.Fatalf("updated NFO: %+v", v)
	}
}
