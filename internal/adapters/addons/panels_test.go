package addons

import (
	"slices"
	"strings"
	"testing"

	"studiora/internal/domain/addon"
)

func addPanel(t *testing.T, s *Set, version, product, script string) {
	t.Helper()
	addFile(t, s, "site-words-"+version, map[string][]byte{addon.PanelFile: []byte(script), addon.PanelStyle: []byte("p{}"), "secret.txt": []byte("no"),
		addon.ManifestFile: []byte(`{"contract":1,"id":"site-words","name":{"en":"Site words"},"version":"` + version + `",
		"released":"2026-12-0` + version[:1] + `","product":"` + product + `","hooks":["panel"],"place":"languages","permissions":["languages"]}`)}, packKey)
}

func TestPanelComesFromTheNewestCheckedPack(t *testing.T) {
	s := newSet(t)
	addPanel(t, s, "1.0.0", "notes", "one")
	addPanel(t, s, "2.0.0", "notes", "two")
	extras := s.Extras()
	if len(extras.Panels) != 1 || !slices.Equal(extras.Permissions, []string{addon.PermissionLanguages}) {
		t.Fatalf("%+v", extras)
	}
	if p := extras.Panels[0]; p.ID != "site-words" || p.Version != "2.0.0" || p.Place != "languages" || !p.Styled {
		t.Errorf("%+v", p)
	}
	if data, ok := s.PanelFile("site-words", "2.0.0", addon.PanelFile); !ok || string(data) != "two" {
		t.Errorf("%q, %v", data, ok)
	}
	for _, ask := range [][3]string{{"site-words", "1.0.0", addon.PanelFile}, {"site-words", "2.0.0", "secret.txt"}, {"site-words", "2.0.0", addon.ManifestFile}, {"other", "2.0.0", addon.PanelFile}} {
		if _, ok := s.PanelFile(ask[0], ask[1], ask[2]); ok {
			t.Errorf("%s is served", strings.Join(ask[:], "/"))
		}
	}
}

func TestUncoveredPackAddsNothingToTheStudio(t *testing.T) {
	s := newSet(t)
	addPanel(t, s, "1.0.0", "other", "one")
	if extras := s.Extras(); extras.Panels == nil || len(extras.Panels)+len(extras.Permissions) != 0 {
		t.Errorf("%+v", extras)
	}
}
