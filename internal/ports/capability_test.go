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
		{Path: "site.language", Message: info.Capabilities[0].Note},
		{Path: "tokens.scrollToTop", Message: info.Capabilities[4].Note},
	}
	if got := info.UnsupportedSettings(doc); !slices.Equal(want, got) {
		t.Fatalf("configured unsupported fields: got %v, want %v", got, want)
	}
}
