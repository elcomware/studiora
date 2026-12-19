package design

import (
	"strings"
	"testing"
)

func TestSiteScrollbarUsesThePaletteAndProtectsItsSchema(t *testing.T) {
	d := load(t, "simple")
	d.Site = &Site{Scrollbar: &SiteScrollbar{Thumb: "contrast", Track: "base"}}
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "site.scrollbar") {
		t.Fatalf("version 1 should not silently accept scrollbar settings: %v", err)
	}
	saved := d.ForWrite()
	if saved.Schema != 22 || saved.PublishedDesign().Schema != 22 || saved.Validate() != nil {
		t.Fatalf("valid authored pair not preserved: %d %v", saved.Schema, saved.Validate())
	}
	thumb, track, ok := saved.ScrollbarColours()
	if !ok || thumb != "#111111" || track == thumb {
		t.Fatalf("resolved palette pair = %q %q, %v", thumb, track, ok)
	}
	saved.Site.Scrollbar.Track = "contrast"
	if _, _, ok := saved.ScrollbarColours(); ok {
		t.Fatal("insufficient contrast must leave the native scrollbar alone")
	}
	saved.Site.Scrollbar.Track = "missing"
	if err := saved.Validate(); err == nil || !strings.Contains(err.Error(), "site.scrollbar.track") {
		t.Fatalf("missing palette entry should be rejected: %v", err)
	}
}
