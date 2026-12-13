// Package s6bprobe supplies the shared S6b browser fixture and its oracle.
package s6bprobe

import (
	_ "embed"

	"studiora/internal/domain/design"
)

//go:embed oracle.cjs
var Browser []byte

const PageID = "fidelity-s6b"

type Probe struct {
	Consent []Consent `json:"consent"`
}

type Consent struct {
	ID       string `json:"id"`
	Path     string `json:"path"`
	Label    string `json:"label"`
	Fallback string `json:"fallback"`
	Frame    string `json:"frame"`
	Video    bool   `json:"video"`
}

// Add publishes a separate page on Blank, where its element defaults test
// both the existing layouts and the specific S6b nodes.
func Add(doc *design.Document) *Probe {
	if doc.Tokens.Elements == nil {
		doc.Tokens.Elements = make(map[string]map[string]string)
	}
	for _, item := range []struct{ key, prop, value string }{
		{"paragraph", "letterSpacing", "0.4px"},
		{"quote", "fontSize", "28px"},
		{"separator", "borderWidth", "3px"},
		{"list", "fontWeight", "600"},
		{"table", "borderRadius", "7px"},
		{"table-header", "color", "accent"},
	} {
		if doc.Tokens.Elements[item.key] == nil {
			doc.Tokens.Elements[item.key] = make(map[string]string)
		}
		doc.Tokens.Elements[item.key][item.prop] = item.value
	}
	const page = "page:" + PageID
	fixture := &Probe{Consent: []Consent{
		{
			ID: "s6b-map", Path: page + "/9", Label: "S6b map",
			Fallback: "https://www.openstreetmap.org/?mlat=0&mlon=0#map=15/0/0",
			Frame:    "https://www.openstreetmap.org/export/embed.html?bbox=-0.0102996826171875%2C-0.006866455078125%2C0.0102996826171875%2C0.006866455078125&layer=mapnik&marker=0%2C0",
		},
		{
			ID: "s6b-youtube", Path: page + "/10", Label: "S6b YouTube video", Video: true,
			Fallback: "https://www.youtube.com/watch?t=30s&v=S6bFixture1",
			Frame:    "https://www.youtube-nocookie.com/embed/S6bFixture1?autoplay=1&start=30",
		},
		{
			ID: "s6b-vimeo", Path: page + "/11", Label: "S6b Vimeo video", Video: true,
			Fallback: "https://vimeo.com/128456789#t=45s",
			Frame:    "https://player.vimeo.com/video/128456789?autoplay=1&dnt=1#t=45s",
		},
	}}
	row := func(name, value string) design.Node {
		return design.Node{Type: design.NodeTableRow, Children: []design.Node{
			{Type: design.NodeTableCell, Props: map[string]string{"text": name}},
			{Type: design.NodeTableCell, Props: map[string]string{"text": value}},
		}}
	}
	doc.Pages = append(doc.Pages, design.Page{
		ID: PageID, Slug: PageID, Title: "S6b styles and embeds", Status: design.PagePublished,
		Nodes: []design.Node{
			{Type: design.NodeHeading, Props: map[string]string{
				"text": "S6b motion heading", "level": "1", "anchor": "s6b-motion",
				"rotate": "-17", "rotate@desktop": "0", "animation": "rise",
				"animationDelay": "600", "animationDelay@desktop": "0",
				"maxWidth": "16rem", "margin": "0 0 3rem",
			}},
			{Type: design.NodeButton, Props: map[string]string{"text": "Jump to the S6b paragraph", "url": "#s6b-paragraph"}},
			{Type: design.NodeParagraph, Props: map[string]string{"text": "S6b paragraph default", "anchor": "s6b-paragraph"}},
			{Type: design.NodeQuote, Props: map[string]string{"text": "S6b nested quotation", "anchor": "s6b-quote"}},
			{Type: design.NodeSeparator, Props: map[string]string{"anchor": "s6b-separator"}},
			{Type: design.NodeList, Props: map[string]string{"anchor": "s6b-list"}, Children: []design.Node{
				{Type: design.NodeListItem, Props: map[string]string{"text": "S6b list item"}},
			}},
			{Type: design.NodeTable, Props: map[string]string{"header": "true", "anchor": "s6b-table", "caption": "S6b comparison"},
				Children: []design.Node{row("S6b table heading", "Value"), row("S6b table cell", "28")}},
			{Type: design.NodeButton, Props: map[string]string{"text": "Jump to the second S6b slide", "url": "#s6b-slide-heading"}},
			{Type: design.NodeSlideshow, Props: map[string]string{"transition": "fade"}, Children: []design.Node{
				{Type: design.NodeSlide, Children: []design.Node{{Type: design.NodeHeading,
					Props: map[string]string{"text": "S6b first fade slide", "level": "2"}}}},
				{Type: design.NodeSlide, Children: []design.Node{{Type: design.NodeHeading,
					Props: map[string]string{"text": "S6b second fade slide", "level": "2", "anchor": "s6b-slide-heading"}}}},
			}},
			{Type: design.NodeMap, Props: map[string]string{
				"anchor": fixture.Consent[0].ID, "label": fixture.Consent[0].Label, "lat": "0", "lng": "0", "zoom": "15", "height": "50%",
			}},
			{Type: design.NodeEmbed, Props: map[string]string{
				"anchor": fixture.Consent[1].ID, "title": fixture.Consent[1].Label, "provider": "youtube", "video": "S6bFixture1", "start": "30", "ratio": "4:3",
			}},
			{Type: design.NodeEmbed, Props: map[string]string{
				"anchor": fixture.Consent[2].ID, "title": fixture.Consent[2].Label, "provider": "vimeo", "video": "128456789", "start": "45", "ratio": "16:9",
			}},
		},
	})
	return fixture
}
