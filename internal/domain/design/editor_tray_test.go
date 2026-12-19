package design

import (
	"encoding/json"
	"strings"
	"testing"
)

func testTrayBody() Node {
	return Node{Type: NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []Node{
		{Type: NodeHeading, Props: map[string]string{"text": "Private tray heading"}},
		{Type: NodeButton, Props: map[string]string{"text": "Private tray action", "url": "https://example.org/editor-only"}},
	}}
}

func TestEditorTrayPromotesOnlyAnEditorDocumentAndIsOmittedFromProjection(t *testing.T) {
	d := load(t, "simple")
	if d.ForWrite().Schema != SchemaVersion {
		t.Fatal("ordinary design was needlessly upgraded")
	}
	d.EditorTray = []HeldSectionContent{{ID: "held-hero", PageID: d.Pages[0].ID, Body: testTrayBody()}}
	if err := d.Validate(); err == nil {
		t.Fatal("schema 1 accepted unpublished tray data")
	}
	d = d.ForWrite()
	if d.Schema != EditorTraySchemaVersion || d.CheckReadableSchema() != nil {
		t.Fatalf("tray did not select the readable editor format: schema %d", d.Schema)
	}
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	private, err := json.Marshal(d)
	if err != nil || !strings.Contains(string(private), "Private tray heading") {
		t.Fatalf("private save did not preserve the authored contents: %v", err)
	}
	output := d.PublishedDesign()
	public, err := json.Marshal(output)
	if err != nil || strings.Contains(string(public), "Private tray heading") || strings.Contains(string(public), "editor-only") || strings.Contains(string(public), "editorTray") {
		t.Fatalf("public projection includes editor state: %v", err)
	}
	if len(output.Pages) != len(d.Pages) || len(d.EditorTray) != 1 {
		t.Fatal("projection changed public page count or mutated the private design")
	}
	d.EditorTray = nil
	if d.ForWrite().Schema != EditorTraySchemaVersion {
		t.Fatal("removing the last entry must not silently downgrade an editor document")
	}
}

func TestEditorTrayAndFixedDividerKeepTheirSeparateEditorAndPublicData(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeSeparator, Props: map[string]string{
		"dividerKind": "line", "dividerFixedColor": "#2c3c76",
	}})
	d.EditorTray = []HeldSectionContent{{ID: "held-hero", PageID: d.Pages[0].ID, Body: testTrayBody()}}
	d = d.ForWrite()
	if d.Schema != FixedDividerColorSchemaVersion {
		t.Fatalf("saved project lost the newer divider format: %d", d.Schema)
	}
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	out := d.PublishedDesign()
	if out.Schema != FixedDividerColorSchemaVersion || len(out.EditorTray) != 0 ||
		out.Pages[0].Nodes[len(out.Pages[0].Nodes)-1].Prop("dividerFixedColor") != "#2c3c76" ||
		len(d.EditorTray) != 1 {
		t.Fatal("public projection changed the divider or exposed private content")
	}
	d.EditorTray = nil
	if d.ForWrite().Schema != FixedDividerColorSchemaVersion {
		t.Fatal("restoring the last entry downgraded the project")
	}
}

func TestEditorTrayRejectsUnsafeUnpublishedMediaAndMalformedSlots(t *testing.T) {
	for _, tc := range []struct {
		name, want string
		change     func(*Document, *HeldSectionContent)
	}{
		{"missing page", "page", func(_ *Document, entry *HeldSectionContent) { entry.PageID = "missing" }},
		{"unknown slot", "body", func(_ *Document, entry *HeldSectionContent) { entry.Body.Props["sectionSlot"] = "lead" }},
		{"duplicate receipt", "duplicate", func(d *Document, entry *HeldSectionContent) { d.EditorTray = append(d.EditorTray, *entry) }},
		{"local image", "media", func(_ *Document, entry *HeldSectionContent) {
			entry.Body.Children = append(entry.Body.Children, Node{Type: NodeImage, Props: map[string]string{"src": "assets/held.png"}})
		}},
		{"local asset link", "media", func(_ *Document, entry *HeldSectionContent) {
			entry.Body.Children[1].Props["url"] = "/assets/held.png"
		}},
		{"asset style", "media", func(_ *Document, entry *HeldSectionContent) { entry.Body.Props["backgroundImage"] = "assets/bg.png" }},
		{"too much stored content", "limit", func(_ *Document, entry *HeldSectionContent) {
			entry.Body.Children[0].Props["text"] = strings.Repeat("x", 80_000)
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d := load(t, "simple")
			d.EditorTray = []HeldSectionContent{{ID: "held-hero", PageID: d.Pages[0].ID, Body: testTrayBody()}}
			tc.change(&d, &d.EditorTray[0])
			err := d.ForWrite().Validate()
			if err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("expected a bounded tray validation error containing %q, got %v", tc.want, err)
			}
		})
	}
}
