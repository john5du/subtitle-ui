package textsort

import "testing"

func TestSortKeyPinyin(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"阿凡达", "afanda"},
		{"霸王别姬", "bawangbieji"},
		{"Batman", "batman"},
		{"  Hello  ", "hello"},
		{"", ""},
	}
	for _, tc := range cases {
		if got := SortKey(tc.in); got != tc.want {
			t.Fatalf("SortKey(%q)=%q want %q", tc.in, got, tc.want)
		}
	}
}

func TestSortKeyChinesePinyinOrder(t *testing.T) {
	// Expected pinyin keys: afanda, batman, bawangbieji, changjinhu.
	order := []string{"阿凡达", "Batman", "霸王别姬", "长津湖"}
	for i := 1; i < len(order); i++ {
		prev, next := SortKey(order[i-1]), SortKey(order[i])
		if prev >= next {
			t.Fatalf("expected %q < %q (keys %q / %q)", order[i-1], order[i], prev, next)
		}
	}
}
