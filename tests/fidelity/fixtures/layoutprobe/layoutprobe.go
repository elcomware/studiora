// Package layoutprobe supplies the S4 pages and browser assertions for both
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
	Transition    string   `json:"transition"`
	Content       Marker   `json:"content"`
	Sidebar       Marker   `json:"sidebar"`
	Widget        Marker   `json:"widget"`
	SecondWidget  Marker   `json:"secondWidget"`
	Slides        []Marker `json:"slides"`
	SlideshowPath string   `json:"slideshowPath"`
	IntervalMS    int      `json:"intervalMs"`
}

// Add adds separately routed S4 pages to the Blank starter and returns their
// probes by page ID. Each page has its own sidebar, widget area and slideshow.
func Add(doc *design.Document) map[string]*Probe {
	right := addPage(doc, PageID, "right", "slide", "S4")
	left := addPage(doc, "fidelity-s4-left", "left", "fade", "S4 left")
	return map[string]*Probe{right.PageID: right, left.PageID: left}
}

func addPage(doc *design.Document, pageID, side, transition, label string) *Probe {
	sidebarID := pageID + "-sidebar"
	sidebarPath := "part:" + sidebarID
	pagePath := "page:" + pageID
	tpl := doc.TemplateFor(design.Page{})
	tpl.ID = pageID
	tpl.Name = label + " fidelity page"
	tpl.Sidebar = &design.TemplateSidebar{Part: sidebarID, Side: side, Width: "18rem"}
	doc.Templates = append(doc.Templates, tpl)

	probe := &Probe{
		PageID:        pageID,
		Side:          side,
		Transition:    transition,
		Content:       Marker{Path: pagePath + "/0/0", Text: label + " main column"},
		Sidebar:       Marker{Path: sidebarPath + "/0/0", Text: label + " sidebar column"},
		Widget:        Marker{Path: sidebarPath + "/0/1/0", Text: label + " widget default content"},
		SecondWidget:  Marker{Path: sidebarPath + "/0/1/1", Text: label + " second widget default content"},
		SlideshowPath: pagePath + "/0/2",
		Slides: []Marker{
			{Path: pagePath + "/0/2/0/0", Text: label + " first slide"},
			{Path: pagePath + "/0/2/1/0", Text: label + " second slide"},
			{Path: pagePath + "/0/2/2/0", Text: label + " third slide"},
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
		ID: sidebarID, Name: label + " fidelity sidebar", Area: design.AreaSidebar,
		Nodes: []design.Node{{
			Type: design.NodeGroup, Props: map[string]string{"tag": "section"},
			Children: []design.Node{
				textNode(design.NodeHeading, probe.Sidebar.Text),
				{
					Type:  design.NodeArea,
					Props: map[string]string{"name": pageID + "-widgets", "label": label + " test widgets"},
					Children: []design.Node{
						textNode(design.NodeParagraph, probe.Widget.Text),
						textNode(design.NodeParagraph, probe.SecondWidget.Text),
					},
				},
			},
		}},
	})

	show := design.Node{Type: design.NodeSlideshow, Props: map[string]string{
		"transition": transition, "interval": "2", "autoplay": "true",
	}}
	for _, slide := range probe.Slides {
		show.Children = append(show.Children, design.Node{
			Type: design.NodeSlide, Props: map[string]string{"minHeight": "8rem"},
			Children: []design.Node{textNode(design.NodeHeading, slide.Text)},
		})
	}
	doc.Pages = append(doc.Pages, design.Page{
		ID: pageID, Slug: pageID, Title: label + " layout probe",
		Status: design.PagePublished, Template: tpl.ID,
		Nodes: []design.Node{{
			Type: design.NodeGroup, Props: map[string]string{"tag": "section"},
			Children: []design.Node{
				textNode(design.NodeHeading, probe.Content.Text),
				textNode(design.NodeParagraph, label+" page body stays clear of the sidebar."),
				show,
			},
		}},
	})
	return probe
}
