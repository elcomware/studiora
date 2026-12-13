package design

import (
	"strings"
	"testing"
)

// s4 returns the simple starter with a sidebar on the page template, a
// slideshow on the home page and a widget area in the footer.
func s4(t *testing.T) Document {
	d := load(t, "simple")
	d.Parts = append(d.Parts, Part{ID: "sidebar", Name: "Sidebar", Area: AreaSidebar, Nodes: []Node{
		{Type: NodeArea, Props: map[string]string{"name": "sidebar-widgets", "label": "Sidebar widgets"}, Children: []Node{
			{Type: NodeParagraph, Props: map[string]string{"text": "Shown until the CMS fills this area."}},
		}},
	}})
	for i := range d.Templates {
		if d.Templates[i].ID == "page" {
			d.Templates[i].Sidebar = &TemplateSidebar{Part: "sidebar", Side: "right", Width: "18rem"}
		}
	}
	for i := range d.Parts {
		if d.Parts[i].Area == AreaFooter {
			d.Parts[i].Nodes = append(d.Parts[i].Nodes, Node{Type: NodeArea, Props: map[string]string{"name": "footer-widgets"}})
		}
	}
	d.Pages[0].Nodes = append([]Node{{Type: NodeSlideshow,
		Props: map[string]string{"transition": "fade", "interval": "6", "autoplay": "true", "dots": "hide"},
		Children: []Node{
			{Type: NodeSlide, Props: map[string]string{"backgroundImage": "assets/one.jpg", "minHeight": "60vh"}, Children: []Node{
				{Type: NodeHeading, Props: map[string]string{"text": "Fresh every morning"}},
			}},
			{Type: NodeSlide},
		}}}, d.Pages[0].Nodes...)
	return d
}

func TestS4DocumentIsValid(t *testing.T) {
	if got := issues(t, s4(t)); len(got) != 0 {
		t.Fatalf("valid S4 document refused: %v", got)
	}
}

func TestS4Refusals(t *testing.T) {
	tpl := func(d *Document, id string) *Template {
		for i := range d.Templates {
			if d.Templates[i].ID == id {
				return &d.Templates[i]
			}
		}
		t.Fatalf("no template %s", id)
		return nil
	}
	show := func(d *Document) *Node { return &d.Pages[0].Nodes[0] }
	for _, c := range []struct {
		name string
		edit func(d *Document)
		want string
	}{
		{"unknown sidebar part", func(d *Document) { tpl(d, "page").Sidebar.Part = "nope" }, `sidebar must name a part with area sidebar, got "nope"`},
		{"header as sidebar", func(d *Document) { tpl(d, "page").Sidebar.Part = "header" }, "area sidebar"},
		{"bad side", func(d *Document) { tpl(d, "page").Sidebar.Side = "top" }, `side must be "left" or "right"`},
		{"bad width", func(d *Document) { tpl(d, "page").Sidebar.Width = "wide" }, "width must be a CSS length"},
		{"sidebar without content slot", func(d *Document) {
			var strip func([]Node) []Node
			strip = func(ns []Node) []Node {
				var keep []Node
				for _, n := range ns {
					if n.Type != NodeContent {
						n.Children = strip(n.Children)
						keep = append(keep, n)
					}
				}
				return keep
			}
			p := tpl(d, "page")
			p.Nodes = strip(p.Nodes)
		}, "add a content node"},
		{"empty slideshow", func(d *Document) { show(d).Children = nil }, "needs at least one slide"},
		{"heading directly in slideshow", func(d *Document) {
			show(d).Children = append(show(d).Children, Node{Type: NodeHeading, Props: map[string]string{"text": "x"}})
		}, "slideshow may only contain slide nodes"},
		{"slide outside slideshow", func(d *Document) { d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeSlide}) }, "slide must be inside slideshow"},
		{"interval too short", func(d *Document) { show(d).Props["interval"] = "1" }, "interval must be 2 to 30 seconds"},
		{"bad transition", func(d *Document) { show(d).Props["transition"] = "spin" }, `"spin" is not a valid transition`},
		{"area on a page", func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeArea, Props: map[string]string{"name": "page-area"}})
		}, "areas belong in templates and parts"},
		{"duplicate area name", func(d *Document) {
			d.Parts[0].Nodes = append(d.Parts[0].Nodes, Node{Type: NodeArea, Props: map[string]string{"name": "footer-widgets"}})
		}, `area name "footer-widgets" is already used`},
		{"bad area name", func(d *Document) { d.Parts[len(d.Parts)-1].Nodes[0].Props["name"] = "Side Bar" }, "area name must be a slug"},
		{"unknown part area", func(d *Document) { d.Parts[0].Area = "aside" }, "area must be header, footer, sidebar or general"},
	} {
		t.Run(c.name, func(t *testing.T) {
			d := s4(t)
			c.edit(&d)
			got := strings.Join(issues(t, d), "\n")
			if !strings.Contains(got, c.want) {
				t.Fatalf("want an issue containing %q, got:\n%s", c.want, got)
			}
		})
	}
}
