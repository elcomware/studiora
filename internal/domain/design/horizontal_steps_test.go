package design

import "testing"

func TestHorizontalStepsProtectedWithSharedDividersAndPrivateBody(t *testing.T) {
	step := Node{Type: NodeList, Props: map[string]string{"ordered": "true", "listSteps": "circle", "stepLayout": "horizontal"}, Children: []Node{
		{Type: NodeListItem, Props: map[string]string{"text": "First"}},
		{Type: NodeListItem, Props: map[string]string{"text": "Second"}},
	}}
	for _, kind := range []string{"page before divider", "page after divider", "private-only"} {
		t.Run(kind, func(t *testing.T) {
			d := load(t, "simple")
			d.DividerStyles = []SharedDividerStyle{{ID: "line", Name: "Rule", Style: "dashed", Thickness: "3px", FixedColor: "#2c3c76"}}
			line := sharedDividerFixture("an-authored-rule", "line")
			d.Pages[0].Nodes = []Node{line}
			switch kind {
			case "page before divider":
				d.Pages[0].Nodes = []Node{step, line}
			case "page after divider":
				d.Pages[0].Nodes = []Node{line, step}
			default:
				d.EditorTray = []HeldSectionContent{{ID: "held-one", PageID: d.Pages[0].ID, Body: Node{
					Type: NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []Node{step},
				}}}
			}
			saved := d.ForWrite()
			if saved.Schema != HorizontalStepSchemaVersion || saved.Validate() != nil {
				t.Fatalf("mixed document must use the horizontal Steps schema, got %d (%v)", saved.Schema, saved.Validate())
			}
			public := saved.PublishedDesign()
			want := HorizontalStepSchemaVersion
			if kind == "private-only" {
				want = 17
			}
			if public.Schema != want || public.Validate() != nil {
				t.Fatalf("public schema=%d (want %d), validation: %v", public.Schema, want, public.Validate())
			}
			if len(public.DividerStyles) != 0 || len(public.EditorTray) != 0 ||
				public.anyDesignNode(func(n Node) bool { return n.Prop("dividerStyleRef") != "" }, true) {
				t.Fatal("horizontal Steps projection retained a private catalogue, ref, or body")
			}
			if len(saved.DividerStyles) != 1 || line.Prop("dividerStyleRef") != "line" {
				t.Fatal("projection changed the saved divider data")
			}
			restored := saved
			restored.Pages = nil
			restored.EditorTray = nil
			if restored.ForWrite().Schema != HorizontalStepSchemaVersion {
				t.Fatal("sticky schema downgraded when the feature was removed")
			}
			future := saved
			future.Schema = HorizontalStepSchemaVersion + 1
			if future.CheckReadableSchema() == nil || future.ForWrite().Schema != future.Schema || future.PublishedDesign().Schema != future.Schema {
				t.Fatal("an unknown future schema was normalized")
			}
		})
	}
}

func TestHorizontalStepsAndPhotoLabelsHaveDistinctReadableVersions(t *testing.T) {
	label := Node{Type: NodeImage, Props: map[string]string{
		"src": "https://example.com/portrait.png", "caption": "Founder", "captionPlacement": "overlay", "captionTone": "blue",
	}}
	steps := Node{Type: NodeList, Props: map[string]string{"ordered": "true", "listSteps": "circle", "stepLayout": "horizontal"}, Children: []Node{
		{Type: NodeListItem, Props: map[string]string{"text": "First"}},
		{Type: NodeListItem, Props: map[string]string{"text": "Second"}},
	}}
	d := load(t, "simple")
	d.Pages[0].Nodes = []Node{label}
	photoOnly := d.ForWrite()
	if photoOnly.Schema != 20 || photoOnly.Validate() != nil || !photoOnly.PublishedDesign().UsesPhotoLabels() {
		t.Fatalf("an unchanged portrait project should still use 20: %d (%v)", photoOnly.Schema, photoOnly.Validate())
	}
	for _, nodes := range [][]Node{{label, steps}, {steps, label}} {
		d.Pages[0].Nodes = nodes
		saved := d.ForWrite()
		public := saved.PublishedDesign()
		if saved.Schema != 21 || public.Schema != 21 || saved.Validate() != nil || public.Validate() != nil || !public.UsesHorizontalSteps() || !public.UsesPhotoLabels() {
			t.Fatalf("both active preferences must survive in schema 21, got %d/%d (%v/%v)", saved.Schema, public.Schema, saved.Validate(), public.Validate())
		}
		oldFloor := saved
		oldFloor.Schema = 20
		if oldFloor.Validate() == nil || oldFloor.ForWrite().Schema != 21 {
			t.Fatal("a schema 20 reader must not silently accept newly authored horizontal Steps")
		}
	}
	d.Pages[0].Nodes = []Node{label}
	d.EditorTray = []HeldSectionContent{{ID: "held-one", PageID: d.Pages[0].ID, Body: Node{
		Type: NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []Node{steps},
	}}}
	saved := d.ForWrite()
	public := saved.PublishedDesign()
	if saved.Schema != 21 || saved.Validate() != nil || public.Schema != 20 || public.Validate() != nil || !public.UsesPhotoLabels() || public.UsesHorizontalSteps() || len(public.EditorTray) != 0 {
		t.Fatalf("holding private Steps preserves the public photo at schema 20; saw %d/%d (%v/%v)", saved.Schema, public.Schema, saved.Validate(), public.Validate())
	}
}
