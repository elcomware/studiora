package capabilitycatalog

import (
	"slices"
	"testing"

	"studiora/internal/ports"
)

func TestSharedDefaultsRetainAdapterDecisions(t *testing.T) {
	override := ports.Capability{
		Feature: "node.contact-form", Support: ports.CapabilityCompanion, Companion: "Adapter add-on",
	}
	defaults := Nodes(ports.CapabilityNone, "This adapter does not install authored nodes.")
	got := Add([]ports.Capability{override}, defaults)
	if got[0] != override || len(got) != len(defaults) {
		t.Fatalf("shared defaults shadowed a destination-specific decision: %#v", got)
	}
	if n := slices.IndexFunc(defaults, func(c ports.Capability) bool { return c.Feature == override.Feature }); n < 0 ||
		defaults[n].Support != ports.CapabilityNone {
		t.Fatal("merging an adapter capability changed shared defaults")
	}
}
