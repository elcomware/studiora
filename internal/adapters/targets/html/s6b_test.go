package html

import (
	"regexp"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestS6bAnchorsIdentifyAuthoredElements(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Nodes[0].Props["anchor"] = "banner"
	for i := range d.Templates {
		if d.Templates[i].ID == "front-page" {
			d.Templates[i].Nodes[0].Props["anchor"] = "header-part"
		}
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		design.Node{Type: design.NodeButton, Props: map[string]string{"anchor": "jump", "text": "Opening times", "url": "#hours"}},
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"anchor": "hours", "text": "We open daily."}},
		design.Node{Type: design.NodeList, Props: map[string]string{"anchor": "hours-list"}, Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{"anchor": "list-item", "text": "9 am"}},
		}},
		design.Node{Type: design.NodeTable, Props: map[string]string{"anchor": "hours-table", "header": "true"}, Children: []design.Node{
			{Type: design.NodeTableRow, Props: map[string]string{"anchor": "table-row"}, Children: []design.Node{
				{Type: design.NodeTableCell, Props: map[string]string{"anchor": "table-cell", "text": "Open"}},
			}},
		}},
		design.Node{Type: design.NodeSocialLinks, Props: map[string]string{"anchor": "social-links"}, Children: []design.Node{
			{Type: design.NodeSocialLink, Props: map[string]string{"anchor": "social-item", "service": "mail", "url": "mailto:a@example.com"}},
		}},
	)
	for _, preview := range []bool{false, true} {
		page := string(compile(t, ports.Source{Design: d, Preview: preview}).Files["site/index.html"])
		for _, check := range []struct{ tag, id string }{
			{"div", "header-part"}, {"header", "banner"}, {"a", "jump"}, {"p", "hours"},
			{"ul", "hours-list"}, {"li", "list-item"}, {"figure", "hours-table"}, {"tr", "table-row"},
			{"th", "table-cell"}, {"ul", "social-links"}, {"li", "social-item"},
		} {
			owner := regexp.MustCompile(`<` + check.tag + `\b[^>]*\sid="` + check.id + `"[^>]*>`).FindString(page)
			if owner == "" || preview != strings.Contains(owner, "data-studiora=") {
				t.Errorf("preview %v: anchor %s is not on its authored %s: %q", preview, check.id, check.tag, owner)
			}
		}
		if !strings.Contains(page, `href="#hours"`) {
			t.Errorf("preview %v: missing jump link", preview)
		}
	}
}

func TestS6bAnchoredSlidesKeepWorkingControls(t *testing.T) {
	d := layoutDoc(t)
	show := &d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1]
	show.Children[0].Props["anchor"] = "first-feature"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"anchor": "main", "text": "Authored main anchor"}},
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"anchor": "slideshow-1-2", "text": "Authored slideshow anchor"}},
	)
	page := string(compile(t, ports.Source{Design: d, Preview: true}).Files["site/index.html"])
	slides := regexp.MustCompile(`<div[^>]*\sid="([^"]+)"[^>]*aria-roledescription="slide"[^>]*>(.*?)</div>\s*`).FindAllStringSubmatch(strings.ReplaceAll(page, "\n", " "), -1)
	if len(slides) != 2 || slides[0][1] != "first-feature" || slides[1][1] == "slideshow-1-2" {
		t.Fatalf("slide IDs did not preserve the author's IDs: %v", slides)
	}
	for i, slide := range slides {
		other := slides[1-i][1]
		for _, direction := range []string{"prev", "next"} {
			if !strings.Contains(slide[2], `slideshow-`+direction+`" href="#`+other+`"`) {
				t.Errorf("slide %s is missing the %s link to %s", slide[1], direction, other)
			}
		}
		if !strings.Contains(page, `<li><a href="#`+slide[1]+`" aria-label="Slide `) {
			t.Errorf("pagination does not link to %s", slide[1])
		}
	}
	main := regexp.MustCompile(`<main id="([^"]+)"`).FindStringSubmatch(page)
	if len(main) != 2 || main[1] == "main" || !strings.Contains(page, `class="skip-link" href="#`+main[1]+`"`) {
		t.Errorf("skip link lost its own main landmark: %v", main)
	}
}

func TestS6bReportsOnlyCoRenderedAnchorCollisions(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Nodes[0].Props["anchor"] = "shared-anchor"
	d.Pages[0].Nodes = []design.Node{
		{Type: design.NodeParagraph, Props: map[string]string{"anchor": "shared-anchor", "text": "Collides with the header"}},
		{Type: design.NodeParagraph, Props: map[string]string{"anchor": "per-page", "text": "On the home page"}},
	}
	d.Pages[1].Nodes = []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"anchor": "per-page", "text": "On the about page"}}}
	src := ports.Source{Design: d}
	issues := (Target{}).Compatibility(src)
	if len(issues) != 1 || issues[0].Path != "page:home/0" || !strings.Contains(issues[0].Message, "shared-anchor") || !strings.Contains(issues[0].Message, "part:header/0") {
		t.Fatalf("compatibility = %v, want the shared anchor collision between the home page and header", issues)
	}
	page := string(compile(t, src).Files["site/index.html"])
	if strings.Count(page, `id="shared-anchor"`) != 2 {
		t.Error("both authored anchors should retain their names")
	}
}

func TestS6bConsentPlaceholdersInCanvasAndExports(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		design.Node{Type: design.NodeMap, Props: map[string]string{"anchor": "find-us", "lat": "51.5", "lng": "-0.12", "label": "Find our shop"}},
		design.Node{Type: design.NodeEmbed, Props: map[string]string{"anchor": "watch-us", "provider": "youtube", "video": "dQw4w9WgXcQ", "title": "Bakery tour"}},
	)
	for _, preview := range []bool{false, true} {
		bundle := compile(t, ports.Source{Design: d, Preview: preview})
		page := string(bundle.Files["site/index.html"])
		for _, want := range []string{`id="find-us"`, "Find our shop", "openstreetmap.org/", `id="watch-us"`, "Bakery tour", "dQw4w9WgXcQ"} {
			if !strings.Contains(page, want) {
				t.Errorf("preview %v: placeholder missing %q", preview, want)
			}
		}
		if strings.Contains(page, "<iframe") {
			t.Errorf("preview %v: an embed is loaded before consent", preview)
		}
		var script string
		for name := range bundle.Files {
			if strings.HasSuffix(name, ".js") {
				if script != "" {
					t.Errorf("preview %v: more than one script in the bundle", preview)
				}
				script = strings.TrimPrefix(name, "site/")
			}
		}
		if preview {
			if script != "" || strings.Contains(page, "<script") || strings.Contains(page, "<button") {
				t.Error("the canvas should have links without consent buttons or scripts")
			}
		} else {
			if script == "" || !strings.Contains(page, `<script src="`+script+`" defer></script>`) || strings.Count(page, "<button") != 2 {
				t.Error("the export should have one deferred script and a button per placeholder")
			}
			if strings.Contains(string(bundle.Files["site/about/index.html"]), `<script src="`+script+`"`) {
				t.Error("pages without a consent placeholder should not load its script")
			}
		}
	}
}

func TestS6bQuoteFontSizeReachesQuoteText(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Elements = map[string]map[string]string{"quote": {"fontSize": "28px"}}
	node := design.Node{Type: design.NodeQuote, Props: map[string]string{
		"text": "Fresh loaves", "fontSize@tablet": "30px",
	}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, node)
	bundle := compile(t, ports.Source{Design: d})
	css := string(bundle.Files["site/studiora.css"])
	for _, want := range []string{
		"font-size: var(--studiora-quote-font-size, var(--title-size));",
		".quote { font-size: 28px; --studiora-quote-font-size: 28px; }",
		"." + styleClass(node) + " { font-size: 30px; --studiora-quote-font-size: 30px; }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("quote stylesheet lacks %q", want)
		}
	}
}
