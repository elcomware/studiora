package design

import "testing"

func TestCopyrightText(t *testing.T) {
	cases := []struct {
		props map[string]string
		want  string
	}{
		{nil, "© 2026 Bakery"},
		{map[string]string{"from": "2019"}, "© 2019–2026 Bakery"},
		{map[string]string{"from": "2026"}, "© 2026 Bakery"},
		{map[string]string{"from": "2030", "holder": "Ann Ltd"}, "© 2026 Ann Ltd"},
	}
	for _, c := range cases {
		if got := CopyrightText(Node{Type: NodeCopyright, Props: c.props}, "Bakery", 2026); got != c.want {
			t.Errorf("%v: got %q, want %q", c.props, got, c.want)
		}
	}
}

func TestSocialNamesCoverEveryService(t *testing.T) {
	if got := CopyrightText(Node{}, "Bakery", 0); got != "© Bakery" {
		t.Errorf("without a year: %q", got)
	}
	for _, s := range SocialServices {
		if _, ok := socialNames[s]; !ok {
			t.Errorf("no display name for %q", s)
		}
	}
	if SocialLabel(Node{Props: map[string]string{"service": "x", "label": "Our X"}}) != "Our X" {
		t.Error("an explicit label wins")
	}
}
