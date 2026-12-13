package html

import (
	"fmt"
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
		`<li><a href="#slideshow-1-2" aria-label="Slide 2"></a></li>`,
		`<script src="studiora-slideshow.js" defer></script>`,
	} {
		if !strings.Contains(home, want) {
			t.Errorf("home lacks %q", want)
		}
	}
	// Each slide links to its own neighbours (wrapping), so Previous and
	// Next are right without script; the strip itself takes focus.
	if !strings.Contains(home, `<div class="slides" tabindex="0">`) {
		t.Error("the strip must be keyboard focusable")
	}
	for slide, links := range map[int][2]int{1: {2, 2}, 2: {1, 1}} {
		i := strings.Index(home, fmt.Sprintf(`id="slideshow-1-%d"`, slide))
		end := strings.Index(home[i:], "</div>\n")
		own := home[i : i+end]
		for k, dir := range []string{"prev", "next"} {
			want := fmt.Sprintf(`<a class="slideshow-arrow slideshow-%s" href="#slideshow-1-%d"`, dir, links[k])
			if !strings.Contains(own, want) {
				t.Errorf("slide %d lacks %s", slide, want)
			}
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

func TestScrollToTop(t *testing.T) {
	d := loadStarter(t, "simple")
	b := compile(t, ports.Source{Design: d})
	if strings.Contains(string(b.Files["site/index.html"]), "to-top") {
		t.Error("the button is off by default")
	}
	d.Tokens.ScrollToTop = true
	for _, preview := range []bool{false, true} {
		b = compile(t, ports.Source{Design: d, Preview: preview})
		for _, page := range []string{"site/index.html", "site/about/index.html"} {
			html := string(b.Files[page])
			if !strings.Contains(html, `<a class="to-top" href="#" aria-label="Back to top">`) {
				t.Errorf("%s (preview %v) lacks the button", page, preview)
			}
			if i, j := strings.Index(html, "to-top"), strings.Index(html, "</body>"); i < 0 || j < i {
				t.Errorf("%s: the button belongs at the end of the body", page)
			}
		}
		css := string(b.Files["site/"+Stylesheet])
		if !strings.Contains(css, ".to-top { position: fixed;") || !strings.Contains(css, "background: var(--color-"+d.Tokens.Base.Text+")") {
			t.Errorf("stylesheet lacks the button:\n%s", css)
		}
	}
}
