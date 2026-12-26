package export

import (
	"testing"
	"time"
)

func TestFileName(t *testing.T) {
	at := time.Date(2026, 12, 12, 9, 8, 7, 0, time.UTC)
	cases := map[string]string{
		FileName("acme", "wordpress", KindTheme, "1.2.0", at):  "acme-wordpress-theme-1.2.0.zip",
		FileName("acme", "html", KindSite, "", at):             "acme-html-site-0.0.0.zip",
		FileName("acme", "wordpress", KindPlugin, "2.0.0", at): "acme-wordpress-plugin-2.0.0.zip",
		FileName("acme", "wordpress", KindContent, "9", at):    "acme-wordpress-content-20261212-090807.zip",
	}
	for got, want := range cases {
		if got != want {
			t.Errorf("got %s want %s", got, want)
		}
	}
}

func TestExcludedAndPaths(t *testing.T) {
	for _, p := range []string{".DS_Store", "parts/.git", "node_modules"} {
		if !Excluded(p) {
			t.Errorf("%s should be excluded", p)
		}
	}
	if Excluded("assets/git.svg") {
		t.Error("real files kept")
	}
	b := Bundle{Files: map[string][]byte{"b": nil, "a": nil}}
	if p := b.Paths(); p[0] != "a" || p[1] != "b" {
		t.Fatal(p)
	}
}

// Two plugins of the same version must not end up in one zip name.
func TestNamedBundleKeepsItsOwnZip(t *testing.T) {
	at := time.Date(2026, 12, 25, 0, 0, 0, 0, time.UTC)
	extra := Bundle{Kind: KindPlugin, Name: "studiora-contact", Version: "0.2.0"}
	if got := extra.FileName("acme", "wordpress", at); got != "acme-wordpress-studiora-contact-0.2.0.zip" {
		t.Error(got)
	}
	own := Bundle{Kind: KindPlugin, Version: "0.2.0"}
	if got := own.FileName("acme", "wordpress", at); got != "acme-wordpress-plugin-0.2.0.zip" {
		t.Error(got)
	}
}
