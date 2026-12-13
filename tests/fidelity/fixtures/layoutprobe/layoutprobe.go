// Package layoutprobe supplies the S4 page and browser assertions for both
// fidelity and static export verification.
package layoutprobe

import (
	_ "embed"

	"studiora/internal/domain/design"
)

// Browser is the CommonJS layout oracle loaded by the browser checks.
//
//go:embed oracle.cjs
var Browser []byte

const PageID = "fidelity-s4"

// Marker identifies an authored node by path and unique visible text.
type Marker struct {
	Path string `json:"path"`
	Text string `json:"text"`
}

// Probe describes the layout fixture and its output assertions.
type Probe struct {
	PageID        string   `json:"pageId"`
	Side          string   `json:"side"`
	Content       Marker   `json:"content"`
	Sidebar       Marker   `json:"sidebar"`
	Widget        Marker   `json:"widget"`
	Slides        []Marker `json:"slides"`
	SlideshowPath string   `json:"slideshowPath"`
	IntervalMS    int      `json:"intervalMs"`
}

// Add adds a separately routed S4 page to the Blank starter. It
// leaves the starter's own page template and the earlier probe page intact.
func Add(doc *design.Document) *Probe {
	const sidebarID = "fidelity-s4-sidebar"
	const sidebarPath = "part:" + sidebarID
	const pagePath = "page:" + PageID
	tpl := doc.TemplateFor(design.Page{})
	tpl.ID = PageID
	tpl.Name = "S4 fidelity page"
	tpl.Sidebar = &design.TemplateSidebar{Part: sidebarID, Side: "right", Width: "18rem"}
	doc.Templates = append(doc.Templates, tpl)

	probe := &Probe{
		PageID:        PageID,
		Side:          tpl.Sidebar.Side,
		Content:       Marker{Path: pagePath + "/0/0", Text: "S4 main column"},
		Sidebar:       Marker{Path: sidebarPath + "/0/0", Text: "S4 sidebar column"},
		Widget:        Marker{Path: sidebarPath + "/0/1/0", Text: "S4 widget default content"},
		SlideshowPath: pagePath + "/0/2",
		Slides: []Marker{
			{Path: pagePath + "/0/2/0/0", Text: "S4 first slide"},
			{Path: pagePath + "/0/2/1/0", Text: "S4 second slide"},
			{Path: pagePath + "/0/2/2/0", Text: "S4 third slide"},
		},
		IntervalMS: 2000,
	}
	textNode := func(kind design.NodeType, text string) design.Node {
		props := map[string]string{"text": text}
		if kind == design.NodeHeading {
			props["level"] = "2"
		}
		return design.Node{Type: kind, Props: props}
	}

	doc.Parts = append(doc.Parts, design.Part{
		ID: sidebarID, Name: "S4 fidelity sidebar", Area: design.AreaSidebar,
		Nodes: []design.Node{{
			Type: design.NodeGroup, Props: map[string]string{"tag": "section"},
			Children: []design.Node{
				textNode(design.NodeHeading, probe.Sidebar.Text),
				{
					Type:  design.NodeArea,
					Props: map[string]string{"name": "fidelity-s4-widgets", "label": "S4 test widgets"},
					Children: []design.Node{
						textNode(design.NodeParagraph, probe.Widget.Text),
					},
				},
			},
		}},
	})

	show := design.Node{Type: design.NodeSlideshow, Props: map[string]string{
		"transition": "slide", "interval": "2", "autoplay": "true",
	}}
	for _, slide := range probe.Slides {
		show.Children = append(show.Children, design.Node{
			Type: design.NodeSlide, Props: map[string]string{"minHeight": "8rem"},
			Children: []design.Node{textNode(design.NodeHeading, slide.Text)},
		})
	}
	doc.Pages = append(doc.Pages, design.Page{
		ID: PageID, Slug: PageID, Title: "S4 layout probe",
		Status: design.PagePublished, Template: tpl.ID,
		Nodes: []design.Node{{
			Type: design.NodeGroup, Props: map[string]string{"tag": "section"},
			Children: []design.Node{
				textNode(design.NodeHeading, probe.Content.Text),
				textNode(design.NodeParagraph, "S4 page body stays clear of the sidebar."),
				show,
			},
		}},
	})
	return probe
}
