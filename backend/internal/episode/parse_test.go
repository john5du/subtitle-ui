package episode

import "testing"

func TestResolveVideo(t *testing.T) {
	for _, tc := range []struct {
		file, dir, title, season, episode string
		want                              *Match
	}{
		{"02.mkv", "/TV/Show/Season 1", "", "", "", &Match{1, 2}},
		{"第03集.mkv", `D:\TV\Show\Season 2`, "", "", "", &Match{2, 3}},
		{"S02E04.mkv", "/Show/Season 1", "", "", "", &Match{2, 4}},
		{"S02E04.mkv", "/Show/Season 1", "", "0", "8", &Match{0, 8}},
		{"02.mkv", "/Show/Season 1", "", "3", "", &Match{3, 2}},
		{"S02E04.mkv", "/Show/Season 1", "", "", "5", &Match{2, 5}},
		{"extra.mkv", "/Show/Season 1", "第8集", "bad", "bad", &Match{1, 8}},
		{"extra.mkv", "/Show/Season 1", "", "", "", nil},
		{"02.mkv", "/Show", "", "", "", nil},
	} {
		got := Resolve(tc.file, tc.dir, tc.title, tc.season, tc.episode)
		if (got == nil) != (tc.want == nil) || got != nil && *got != *tc.want {
			t.Errorf("%+v resolved to %+v, want %+v", tc, got, tc.want)
		}
	}
}
