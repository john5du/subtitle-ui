package app

import (
	"encoding/json"
	"os"
	"testing"
	"time"

	"subtitle-ui/backend/internal/episode"
	"subtitle-ui/backend/internal/provider/sonarr"
)

func TestSeasonEpisodeContract(t *testing.T) {
	data, err := os.ReadFile("../../../testdata/season-episodes.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		Input         string
		DefaultSeason int
		Want          *episode.Match
	}
	if err = json.Unmarshal(data, &cases); err != nil {
		t.Fatal(err)
	}
	for _, tc := range cases {
		t.Run(tc.Input, func(t *testing.T) {
			got := episode.Parse(tc.Input, tc.DefaultSeason)
			if (got == nil) != (tc.Want == nil) || got != nil && *got != *tc.Want {
				t.Fatalf("got %+v, want %+v", got, tc.Want)
			}
		})
	}
}

func TestEpisodeHasAired(t *testing.T) {
	now := mustParseTime(t, "2026-07-11T12:00:00Z")
	if !episodeHasAired(sonarr.Episode{AirDate: "2026-07-10"}, now) {
		t.Fatal("past air date should count as aired")
	}
	if episodeHasAired(sonarr.Episode{AirDate: "2026-07-12"}, now) {
		t.Fatal("future air date should not count as aired")
	}
	if episodeHasAired(sonarr.Episode{}, now) {
		t.Fatal("empty air date should not count as aired")
	}
	if !episodeHasAired(sonarr.Episode{AirDateUTC: "2026-07-01T00:00:00Z"}, now) {
		t.Fatal("past utc air date should count as aired")
	}
}

func mustParseTime(t *testing.T, raw string) time.Time {
	t.Helper()
	tt, err := time.Parse(time.RFC3339, raw)
	if err != nil {
		t.Fatal(err)
	}
	return tt
}
