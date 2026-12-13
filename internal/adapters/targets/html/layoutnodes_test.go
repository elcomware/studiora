package html

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/slideshow"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func layoutDoc(t *testing.T) *design.Document {
	t.Helper()
	d := loadStarter(t, "simple")
	d.Parts = append(d.Parts, design.Part{ID: "side", Name: "Side notes", Area: design.AreaSidebar, Nodes: []design.Node{
		{Type: design.NodeParagraph, Props: map[string]string{"text": "Open daily"}},
		{Type: design.NodeArea, Props: map[string]string{"name": "side-widgets", "label": "Sidebar widgets"}, Children: []design.Node{
			{Type: design.NodeParagraph, Props: map[string]string{"text": "Default widget"}},
		}},
	}})
	about, _ := d.Page("about")
	tpl := d.TemplateFor(about)
	for i := range d.Templates {
		if d.Templates[i].ID == tpl.ID {
			d.Templates[i].Sidebar = &design.TemplateSidebar{Part: "side", Side: "left", Width: "18rem"}
		}
	}
	slide := func(text string) design.Node {
		return design.Node{Type: design.NodeSlide, Props: map[string]string{"minHeight": "200px"},
			Children: []design.Node{{Type: design.NodeHeading, Props: map[string]string{"text": text}}}}
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeSlideshow,
		Props:    map[string]string{"transition": "fade", "autoplay": "true", "interval": "4"},
		Children: []design.Node{slide("One"), slide("Two")}})
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	return d
}

func TestSidebarAndAreas(t *testing.T) {
	d := layoutDoc(t)
	b := compile(t, ports.Source{Design: d})
	about := string(b.Files["site/about/index.html"])
	for _, want := range []string{
		`<div class="with-sidebar sidebar-left" style="--sidebar-width:18rem">`,
		`<aside class="sidebar part part-side" aria-label="Side notes">`,
		`<p>Open daily</p>`,
		`<div class="area area-side-widgets">`, `<p>Default widget</p>`,
	} {
		if !strings.Contains(about, want) {
			t.Errorf("about lacks %q", want)
		}
	}
	if i, j := strings.Index(about, `class="content`), strings.Index(about, "<aside"); i < 0 || j < i {
		t.Error("the sidebar follows the content in the markup (it stacks below on phones)")
	}
}

func TestSlideshowWorksWithoutScript(t *testing.T) {
	d := layoutDoc(t)
	b := compile(t, ports.Source{Design: d})
	home := string(b.Files["site/index.html"])
	for _, want := range []string{
		`<div class="studiora-slideshow has-fade has-autoplay interval-4" role="region" aria-roledescription="carousel" aria-label="Slideshow">`,
		`id="slideshow-1-1" role="group" aria-roledescription="slide" aria-label="1 of 2"`,
		`<a class="slideshow-arrow slideshow-next" href="#slideshow-1-2" aria-label="Next slide">`,
		`<li><a href="#slideshow-1-2" aria-label="Slide 2"></a></li>`,
		`<script src="studiora-slideshow.js" defer></script>`,
	} {
		if !strings.Contains(home, want) {
			t.Errorf("home lacks %q", want)
		}
	}
	if string(b.Files["site/"+slideshow.Script]) != slideshow.JS {
		t.Error("the site ships the slideshow script")
	}
	if !strings.Contains(string(b.Files["site/"+Stylesheet]), "scroll-snap-type: x mandatory") {
		t.Error("the stylesheet carries the slideshow CSS")
	}
	if strings.Contains(string(b.Files["site/about/index.html"]), "studiora-slideshow.js") {
		t.Error("only pages with a slideshow load its script")
	}
	preview := compile(t, ports.Source{Design: d, Preview: true})
	if strings.Contains(string(preview.Files["site/index.html"]), "<script") || preview.Files["site/"+slideshow.Script] != nil {
		t.Error("the canvas runs no script")
	}
}
