package design

import (
	"encoding/json"
	"strings"
	"testing"
)

func linkedDocumentFixture(t *testing.T, jsonText string, node Node) Document {
	t.Helper()
	d := load(t, "simple")
	if jsonText != "" {
		if err := json.Unmarshal([]byte(jsonText), &d); err != nil {
			t.Fatal(err)
		}
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, node)
	return d
}

func TestLinkedDividerCatalogRoundtripsWithoutLeakingToPublishedDesign(t *testing.T) {
	catalog := `{"dividerStyles":[{"id":"linked-alpha","name":"Private note: selected studio rule","style":"dashed","thickness":"3px","fixedColor":"#2c3c76"}]}`
	d := linkedDocumentFixture(t, catalog, sharedDividerFixture("owned-anchor", "linked-alpha"))
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "shared divider styles require schema 19") {
		t.Fatalf("linked style must reject a legacy file without protection: %v", err)
	}
	kept := d.ForWrite()
	if kept.Schema != 19 || kept.Validate() != nil {
		t.Fatalf("saved linked design invalid: schema %d, %v", kept.Schema, kept.Validate())
	}
	raw, err := json.Marshal(kept)
	if err != nil || !strings.Contains(string(raw), "Private note: selected studio rule") || !strings.Contains(string(raw), "linked-alpha") {
		t.Fatalf("linked author catalogue didn't serialize: %v", err)
	}
	var copy Document
	if err := json.Unmarshal(raw, &copy); err != nil {
		t.Fatal(err)
	}
	pub := copy.PublishedDesign()
	if pub.Schema != 17 || pub.Validate() != nil {
		t.Fatalf("public projection invalid: schema %d, %v", pub.Schema, pub.Validate())
	}
	n := pub.Pages[0].Nodes[len(pub.Pages[0].Nodes)-1]
	if n.Prop("dividerStyleRef") != "" || n.Prop("dividerFixedColor") != "#2c3c76" || n.Prop("anchor") != "owned-anchor" || n.Prop("dividerTopic") != "true" {
		t.Errorf("lost authored appearance or exposed the reference: %+v", n.Props)
	}
	publicJSON, err := json.Marshal(pub)
	if err != nil || strings.Contains(string(publicJSON), "linked-alpha") || strings.Contains(string(publicJSON), "Private note") {
		t.Fatalf("public bytes leaked editor metadata: %v", err)
	}
	if copy.ForWrite().Schema != 19 || copy.Pages[0].Nodes[len(copy.Pages[0].Nodes)-1].Prop("dividerStyleRef") != "linked-alpha" {
		t.Fatal("publishing changed editor state")
	}
	copy.Schema = 99
	if copy.ForWrite().Schema != 99 || copy.PublishedDesign().Schema != 99 || copy.CheckReadableSchema() == nil {
		t.Fatal("future protect floor changed")
	}
}

func TestLinkedDividerRefusesBrokenOrConflictingLinks(t *testing.T) {
	for _, tc := range []struct {
		name, catalog, problem string
		alter                  func(Node)
	}{
		{"missing", `{"dividerStyles":[]}`, "unknown shared divider style", func(Node) {}},
		{"disagrees", `{"dividerStyles":[{"id":"linked-alpha","name":"Line","style":"solid","thickness":"3px","fixedColor":"#2c3c76"}]}`, "resolved shared divider appearance", func(Node) {}},
		{"two colours", `{"dividerStyles":[{"id":"linked-alpha","name":"Line","style":"dashed","thickness":"3px","token":"accent","fixedColor":"#2c3c76"}]}`, "invalid shared divider appearance", func(Node) {}},
		{"duplicated", `{"dividerStyles":[{"id":"linked-alpha","name":"Line","style":"dashed","thickness":"3px","fixedColor":"#2c3c76"},{"id":"linked-alpha","name":"Line B","style":"solid"}]}`, "duplicate shared divider id", func(Node) {}},
		{"responsive override", `{"dividerStyles":[{"id":"linked-alpha","name":"Line","style":"dashed","thickness":"3px","fixedColor":"#2c3c76"}]}`, "resolved shared divider appearance", func(n Node) { n.Props["borderWidth@mobile"] = "8px" }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			n := sharedDividerFixture("p", "linked-alpha")
			tc.alter(n)
			d := linkedDocumentFixture(t, tc.catalog, n).ForWrite()
			if err := d.Validate(); err == nil || !strings.Contains(err.Error(), tc.problem) {
				t.Fatalf("wanted %q, got %v", tc.problem, err)
			}
		})
	}
}

func TestSharedDividerCatalogPreservesActiveOlderFormatAndSavedFloorWhenRemoved(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, adaptiveFixture("240"))
	d.DividerStyles = []SharedDividerStyle{{ID: "saved-style", Name: "Unlinked private style", Style: "solid"}}
	d = d.ForWrite()
	if d.Schema != 19 || d.Validate() != nil {
		t.Fatalf("saved catalog does not protect adaptive and linked metadata: schema %d, %v", d.Schema, d.Validate())
	}
	guest := d.PublishedDesign()
	if guest.Schema != 18 || len(guest.DividerStyles) > 0 || guest.Validate() != nil {
		t.Fatalf("adaptive should survive a removed private catalog: schema %d, %v", guest.Schema, guest.Validate())
	}
	d.DividerStyles = nil
	if d.ForWrite().Schema != 19 || d.PublishedDesign().Schema != 18 {
		t.Fatal("last catalog removal must not weaken saved historical format protection")
	}
}

func TestSharedDividerEditUpdatesValidCatalogAndUsagesTogether(t *testing.T) {
	catalog := `{"dividerStyles":[{"id":"linked-alpha","name":"Shared default","style":"dashed","thickness":"3px","fixedColor":"#2c3c76"}]}`
	d := linkedDocumentFixture(t, catalog, sharedDividerFixture("test-anchor", "linked-alpha")).ForWrite()
	next := SharedDividerStyle{ID: "linked-alpha", Name: "Selected rule", Style: "double", Thickness: "6px", Token: "accent"}
	p, err := planCatalogDividerEdit(d, next)
	if err != nil || len(p.plan.uses) != 1 {
		t.Fatalf("wanted one valid planned use: %+v, %v", p, err)
	}
	result, err := applyCatalogDividerEdit(d, p)
	if err != nil || result.Validate() != nil || result.DividerStyles[0] != next {
		t.Fatalf("atomic catalogue and node write invalid: %v, %v", err, result.Validate())
	}
	n := result.Pages[0].Nodes[len(result.Pages[0].Nodes)-1]
	if n.Prop("dividerStyle") != "double" || n.Prop("borderWidth") != "6px" || n.Prop("color") != "accent" || n.Prop("dividerFixedColor") != "" {
		t.Fatalf("stale per-node representation: %+v", n.Props)
	}
	if d.DividerStyles[0].Name != "Shared default" {
		t.Fatal("original catalog mutated")
	}
	d.DividerStyles[0].Name = "Someone renamed this style"
	unchanged, err := applyCatalogDividerEdit(d, p)
	if err == nil || unchanged.DividerStyles[0].Name != "Someone renamed this style" {
		t.Fatal("stale catalog overwrite should fail atomically")
	}
}
