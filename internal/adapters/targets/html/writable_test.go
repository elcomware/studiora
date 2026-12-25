package html

import (
	"regexp"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

var (
	writableSpan = regexp.MustCompile(`<span data-studiora-text="[^"]*">([^<]*)</span>`)
	writableMark = regexp.MustCompile(` data-studiora-text="[^"]*"`)
	labelCopy    = regexp.MustCompile(`<span data-studiora-label-copy>(.*?)</span>`)
)

// withoutWritable removes the canvas's own markers, leaving published markup.
func withoutWritable(markup string) string {
	return writableMark.ReplaceAllString(writableSpan.ReplaceAllString(markup, "$1"), "")
}

func withoutLabelCopy(markup string) string { return labelCopy.ReplaceAllString(markup, "$1") }

func TestCanvasNamesWhatEachTextBelongsTo(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Meta.Name, d.Meta.Description = "Corner Bakery", "Fresh every morning"
	d.Menus[0].Items = []design.MenuItem{
		{Label: "Bread", URL: "/bread/"},
		{Label: "Shop", URL: "/shop/", Panel: &design.MenuPanel{Title: "The shop", Intro: "Open daily", Link: "See all"}, Items: []design.MenuItem{
			{Label: "Cakes", URL: "/cakes/", Description: "Made to order"},
			{Label: "Hours", URL: "/hours/", GroupTitle: "Visit"},
		}},
	}
	menu := d.Menus[0].ID
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		design.Node{Type: design.NodeSiteTitle}, design.Node{Type: design.NodeSiteTagline},
		design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Order now", "url": "/order/"}},
		design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Call us", "url": "/call/", "labelIcon": "star"}},
		design.Node{Type: design.NodeImage, Props: map[string]string{"src": "https://example.com/a.png", "caption": "The oven"}},
		design.Node{Type: design.NodeQuote, Props: map[string]string{"text": "Lovely", "cite": "Ada"}},
		design.Node{Type: design.NodeDetails, Props: map[string]string{"summary": "Delivery"}},
		design.Node{Type: design.NodeMenu, Props: map[string]string{"menu": menu, "overlay": "never", "submenu": "mega"}},
	)
	for i := range d.Templates {
		d.Templates[i].Nodes = append(d.Templates[i].Nodes, design.Node{Type: design.NodePageTitle})
	}
	normalized := d.ForWrite()
	src := ports.Source{Design: &normalized, Name: "Bakery project"}
	published := string(compile(t, src).Files["site/index.html"])
	if strings.Contains(published, "data-studiora-text") {
		t.Fatal("published output carries canvas markers")
	}
	src.Preview = true
	canvas, err := (Target{}).RenderCanvas(src, normalized.Pages[0].ID, "")
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{
		` data-studiora-text="site:title">Corner Bakery</a>`,
		` data-studiora-text="site:tagline">Fresh every morning</p>`,
		` data-studiora-text="page:title">`,
		` data-studiora-text="text">Order now</a>`,
		`<span data-studiora-label-copy>Call us</span></a>`,
		`<figcaption data-studiora-text="caption">The oven`,
		`<p data-studiora-text="text">Lovely`, `<cite data-studiora-text="cite">Ada`,
		`<summary data-studiora-text="summary">Delivery`,
		`"menu:` + menu + `/0:label">Bread<`,
		`"menu:` + menu + `/1:panel.title">The shop<`, `"menu:` + menu + `/1:panel.intro">Open daily<`,
		`"menu:` + menu + `/1:panel.link">See all<`,
		`"menu:` + menu + `/1/0:description">Made to order<`,
		`"menu:` + menu + `/1/1:groupTitle">Visit<`, `"menu:` + menu + `/1/1:label">Hours<`,
	} {
		if !strings.Contains(canvas.Body, want) {
			t.Errorf("canvas lacks %s", want)
		}
	}
}

func TestSiteTitleBelongsToTheDesignNotTheProject(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Meta.Name = "Corner Bakery"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeSiteTitle})
	page := string(compile(t, ports.Source{Design: d, Name: "Client draft 3"}).Files["site/index.html"])
	if !strings.Contains(page, "<title>Corner Bakery</title>") || strings.Contains(page, "Client draft 3") {
		t.Error("visitors should see the site title, never the project name")
	}
}
