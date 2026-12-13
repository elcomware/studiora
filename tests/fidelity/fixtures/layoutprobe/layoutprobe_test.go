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
	probes := Add(&doc)
	if err := doc.Validate(); err != nil {
		t.Fatal(err)
	}
	if original, _ := doc.Template("page"); original.Sidebar != nil {
		t.Fatal("fixture changed the starter's default page template")
	}
	if len(probes) != 2 {
		t.Fatalf("got %d layout probes, want 2", len(probes))
	}

	for _, want := range []struct{ id, side, transition, widgetText, secondWidgetText string }{
		{"fidelity-s4", "right", "slide", "S4 widget default content", "S4 second widget default content"},
		{"fidelity-s4-left", "left", "fade", "S4 left widget default content", "S4 left second widget default content"},
	} {
		t.Run(want.id, func(t *testing.T) {
			probe := probes[want.id]
			if probe == nil || probe.PageID != want.id || probe.Side != want.side || probe.Transition != want.transition || probe.IntervalMS != 2000 {
				t.Fatalf("wrong browser fixture: %+v", probe)
			}
			page, ok := doc.Page(want.id)
			if !ok || page.Slug != want.id || page.Status != design.PagePublished || page.Template != want.id {
				t.Fatalf("missing published fixture page and template: %+v", page)
			}
			tpl := doc.TemplateFor(page)
			sidebarID := want.id + "-sidebar"
			if tpl.Sidebar == nil || tpl.Sidebar.Part != sidebarID || tpl.Sidebar.Side != want.side || tpl.Sidebar.Width != "18rem" {
				t.Fatalf("wrong sidebar: %+v", tpl.Sidebar)
			}
			part, ok := doc.Part(sidebarID)
			if !ok || part.Area != design.AreaSidebar || len(part.Nodes) != 1 || len(part.Nodes[0].Children) != 2 {
				t.Fatalf("missing authored sidebar part: %+v", part)
			}
			widget := part.Nodes[0].Children[1]
			if widget.Type != design.NodeArea || widget.Prop("name") != want.id+"-widgets" || len(widget.Children) != 2 {
				t.Fatalf("missing two authored widget defaults: %+v", widget)
			}
			widgetPath := "part:" + sidebarID + "/0/1"
			markers := [2]Marker{probe.Widget, probe.SecondWidget}
			for i, expected := range [2]Marker{
				{Path: widgetPath + "/0", Text: want.widgetText},
				{Path: widgetPath + "/1", Text: want.secondWidgetText},
			} {
				marker := markers[i]
				child := widget.Children[i]
				if marker != expected || child.Type != design.NodeParagraph || child.Prop("text") != expected.Text || len(child.Props) != 1 {
					t.Errorf("widget child at %s = %+v with marker %+v, want unstyled paragraph %q", expected.Path, child, marker, expected.Text)
				}
			}
			if len(page.Nodes) != 1 || len(page.Nodes[0].Children) != 3 {
				t.Fatalf("missing authored page group: %+v", page.Nodes)
			}
			show := page.Nodes[0].Children[2]
			if show.Type != design.NodeSlideshow || show.Prop("transition") != want.transition || show.Prop("autoplay") != "true" ||
				show.Prop("interval") != "2" || len(show.Children) != 3 || len(probe.Slides) != 3 {
				t.Fatalf("wrong slideshow: %+v", show)
			}
			for i, slide := range probe.Slides {
				if children := show.Children[i].Children; len(children) != 1 || children[0].Prop("text") != slide.Text {
					t.Errorf("%s heading = %+v, want %q", slide.Path, children, slide.Text)
				}
			}
		})
	}
}
