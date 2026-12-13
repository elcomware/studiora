package layoutprobe

import (
	"encoding/json"
	"testing"

	"studiora/internal/domain/design"
	embedded "studiora/starters"
)

func TestBlankLayoutProbe(t *testing.T) {
	raw, err := embedded.Designs.ReadFile("designs/blank.json")
	if err != nil {
		t.Fatal(err)
	}
	var doc design.Document
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatal(err)
	}
	probe := Add(&doc)
	if err := doc.Validate(); err != nil {
		t.Fatal(err)
	}
	page, ok := doc.Page(probe.PageID)
	if !ok || page.Template != PageID {
		t.Fatalf("missing fixture page and template: %+v", page)
	}
	tpl := doc.TemplateFor(page)
	if tpl.Sidebar == nil || tpl.Sidebar.Side != probe.Side {
		t.Fatalf("wrong sidebar: %+v", tpl.Sidebar)
	}
	part, ok := doc.Part(tpl.Sidebar.Part)
	if !ok || part.Nodes[0].Children[1].Children[0].Prop("text") != probe.Widget.Text {
		t.Fatalf("missing widget default in sidebar part: %+v", part)
	}
	if original, _ := doc.Template("page"); original.Sidebar != nil {
		t.Fatal("fixture changed the starter's default page template")
	}
	show := page.Nodes[0].Children[2]
	if show.Type != design.NodeSlideshow || len(show.Children) != len(probe.Slides) {
		t.Fatalf("missing authored slides: %+v", show)
	}
	for i, slide := range probe.Slides {
		if got := show.Children[i].Children[0].Prop("text"); got != slide.Text {
			t.Errorf("%s heading = %q, want %q", slide.Path, got, slide.Text)
		}
	}
}
