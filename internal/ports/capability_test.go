package ports

import (
	"slices"
	"testing"

	"studiora/internal/domain/design"
)

func TestUnsupportedSettingsUsesConfiguredFieldsAndAdapterNotes(t *testing.T) {
	info := TargetInfo{Capabilities: []Capability{
		{Feature: "site.language", Support: CapabilityNone, Note: "Use the language setting on the destination."},
		{Feature: "site.direction", Support: CapabilityNone, Note: "Use the direction setting on the destination."},
		{Feature: "site.icon", Support: CapabilityNative},
		{Feature: "site.locales", Support: CapabilityCompanion, Companion: "Sample languages"},
		{Feature: "tokens.scrollToTop", Support: CapabilityNone, Note: "Add the link in the destination layout."},
	}}
	if got := info.UnsupportedSettings(nil); len(got) != 0 {
		t.Fatalf("no design must not produce issues: %v", got)
	}
	doc := &design.Document{Site: &design.Site{
		Language: "fr", Icon: "assets/mark.svg",
		Locales: []design.ContentLocale{{Tag: "en", Label: "English"}},
	}}
	doc.Tokens.ScrollToTop = true
	want := []design.Issue{
		{Path: "site.language", Message: info.Capabilities[0].Note, Disposition: "omitted"},
		{Path: "tokens.scrollToTop", Message: info.Capabilities[4].Note, Disposition: "omitted"},
	}
	if got := info.UnsupportedSettings(doc); !slices.Equal(want, got) {
		t.Fatalf("configured unsupported fields: got %v, want %v", got, want)
	}
}

func TestCapabilityRangesUseThePinnedHomeVersion(t *testing.T) {
	info := TargetInfo{
		CapabilityVersionPin: "sample",
		Pins:                 map[string]string{"sample": "12.0"},
		Capabilities: []Capability{
			{Feature: "always", Support: CapabilityNative},
			{Feature: "bounded", Support: CapabilityCompanion, Companion: "Example", Note: "Install Example.",
				Since: "11.2", Before: "13"},
		},
	}
	if version := info.EffectiveCapabilityVersion(map[string]string{"sample": "11.10.2"}, true); version != "11.10.2" {
		t.Fatalf("project version not preferred: %q", version)
	}
	if version := info.EffectiveCapabilityVersion(map[string]string{"sample": "9.7"}, false); version != "12.0" {
		t.Fatalf("non-home destination borrowed the home pin: %q", version)
	}
	for _, check := range []struct {
		version string
		want    CapabilitySupport
		length  int
	}{
		{"11.1.9", CapabilityNone, 2},
		{"11.2", CapabilityCompanion, 2},
		{"11.10.2", CapabilityCompanion, 2},
		{"13.0", CapabilityNone, 2},
		{"", "", 1},
		{"12.0-beta", "", 1},
	} {
		t.Run(check.version, func(t *testing.T) {
			got := info.CapabilitiesAt(check.version)
			if len(got) != check.length || got[0].Feature != "always" {
				t.Fatalf("wrong verified ranges for %q: %#v", check.version, got)
			}
			if check.length > 1 && (got[1].Support != check.want || (got[1].Support == CapabilityNone && got[1].Companion != "")) {
				t.Fatalf("incorrect range state for %q: %#v", check.version, got[1])
			}
		})
	}
	if info.Capabilities[1].Support != CapabilityCompanion {
		t.Fatal("choosing a project version modified the adapter's original catalogue")
	}
}
