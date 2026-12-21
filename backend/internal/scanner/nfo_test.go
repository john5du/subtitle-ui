package scanner

import "testing"

func TestNormalizeNFODate(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{in: "", want: ""},
		{in: "not-a-date", want: ""},
		{in: "2026-02-30", want: ""},
		{in: "2026-07-09", want: "2026-07-09"},
		{in: " 2026-7-9 ", want: "2026-07-09"},
		{in: "2026-07-09T12:00:00Z", want: "2026-07-09"},
	}
	for _, tc := range cases {
		if got := normalizeNFODate(tc.in); got != tc.want {
			t.Fatalf("normalizeNFODate(%q)=%q want %q", tc.in, got, tc.want)
		}
	}
}
