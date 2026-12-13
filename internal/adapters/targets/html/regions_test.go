package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestS5WebsiteSettings(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Site = &design.Site{
		Language: "fr-CA", Direction: "rtl", Icon: "assets/icons/acme.svg",
		Thumbnail: "assets/cover.png", CustomCSS: "body { color: red; }", CustomJS: "document.body.dataset.ready = 'yes';",
	}
	src := ports.Source{Design: d, Assets: map[string][]byte{"icons/acme.svg": []byte("<svg/>")}}
	for _, preview := range []bool{false, true} {
		src.Preview = preview
		files := compile(t, src).Files
		for name, prefix := range map[string]string{"site/index.html": "", "site/about/index.html": "../"} {
			page := string(files[name])
			for _, want := range []string{`<html lang="fr-CA" dir="rtl">`, `<link rel="icon" href="` + prefix + `assets/icons/acme.svg">`} {
				if !strings.Contains(page, want) {
					t.Errorf("%s, preview %v: missing %s", name, preview, want)
				}
			}
			generated := strings.Index(page, `href="`+prefix+`studiora.css"`)
			custom := strings.Index(page, `href="`+prefix+`studiora-custom.css"`)
			if generated < 0 || custom <= generated {
				t.Errorf("%s, preview %v: custom CSS does not follow generated CSS", name, preview)
			}
			script := `<script src="` + prefix + `studiora-custom.js" defer></script>`
			if preview && strings.Contains(page, "<script") || !preview && !strings.Contains(page, script) {
				t.Errorf("%s, preview %v: wrong custom script tag", name, preview)
			}
		}
		if string(files["site/studiora-custom.css"]) != d.Site.CustomCSS {
			t.Errorf("preview %v: missing or changed custom CSS", preview)
		}
		if preview && files["site/studiora-custom.js"] != nil || !preview && string(files["site/studiora-custom.js"]) != d.Site.CustomJS {
			t.Errorf("preview %v: wrong custom script bundle", preview)
		}
	}
	issues := (Target{}).Compatibility(src)
	if len(issues) != 1 || issues[0].Path != "site.thumbnail" {
		t.Errorf("compatibility = %v, want only the theme thumbnail", issues)
	}
	d.Site = &design.Site{}
	if page := string(compile(t, src).Files["site/index.html"]); !strings.Contains(page, `<html lang="en" dir="ltr">`) {
		t.Error("an empty site object should use English and left-to-right defaults")
	}
	d.Site = nil
	if page := string(compile(t, src).Files["site/index.html"]); !strings.Contains(page, `<html lang="en">`) {
		t.Error("documents without site settings should keep their original HTML element")
	}
}

func TestS5OverlayHeaderAndFullSidebar(t *testing.T) {
	d := layoutDoc(t)
	for i := range d.Parts {
		if d.Parts[i].Area == design.AreaHeader {
			d.Parts[i].Overlay = true
			d.Parts[i].Sticky = true
		}
	}
	for i := range d.Templates {
		if side := d.Templates[i].Sidebar; side != nil {
			side.Height = "full"
		}
	}
	files := compile(t, ports.Source{Design: d, Preview: true}).Files
	about := string(files["site/about/index.html"])
	for _, want := range []string{
		`class="studiora-header-overlay is-sticky"`, `<header`, `class="sidebar part part-side sidebar-full"`,
		`data-studiora="part:header/0"`, `aria-label="Side notes"`,
	} {
		if !strings.Contains(about, want) {
			t.Errorf("about page missing %s", want)
		}
	}
	css := string(files["site/studiora.css"])
	for _, want := range []string{".studiora-header-overlay {", "height: 0", "overflow: visible", ".studiora-header-overlay.is-sticky", ".sidebar-full { min-height: 100vh; min-height: 100dvh; }"} {
		if !strings.Contains(css, want) {
			t.Errorf("stylesheet missing %s", want)
		}
	}
}

func TestS5BackgroundVideoHosts(t *testing.T) {
	d := layoutDoc(t)
	const clip = "assets/clips/sea.webm"
	const bodyClip = "https://example.com/body.webm"
	d.Tokens.Body = map[string]string{"backgroundVideo": bodyClip}
	props := map[string]string{"backgroundVideo": clip}
	d.Pages[1].Nodes = append(d.Pages[1].Nodes,
		design.Node{Type: design.NodeGroup, Props: props, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Foreground"}}}},
		design.Node{Type: design.NodeColumns, Props: props, Children: []design.Node{{Type: design.NodeColumn, Props: props}}},
		design.Node{Type: design.NodeTable, Props: props, Children: []design.Node{{Type: design.NodeTableRow,
			Children: []design.Node{{Type: design.NodeTableCell, Props: map[string]string{"text": "Table text"}}}}}},
	)
	d.Parts[len(d.Parts)-1].Nodes[1].Props["backgroundVideo"] = clip
	show := &d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1]
	show.Props["backgroundVideo"] = clip
	show.Children[0].Props["backgroundVideo"] = clip
	files := compile(t, ports.Source{Design: d, Preview: true, Assets: map[string][]byte{"clips/sea.webm": {1}}}).Files
	about := string(files["site/about/index.html"])
	if strings.Count(about, `src="../assets/clips/sea.webm"`) != 5 || strings.Count(about, `src="https://example.com/body.webm"`) != 1 {
		t.Error("about should render the five container videos and one body video")
	}
	for _, want := range []string{`<body class="has-background-video">`, `muted`, `loop`, `playsinline`, `autoplay`, `aria-hidden="true"`} {
		if !strings.Contains(about, want) {
			t.Errorf("background video markup missing %q", want)
		}
	}
	if i, j := strings.Index(about, `Foreground`), strings.Index(about, `src="../assets/clips/sea.webm"`); i < 0 || j <= i {
		t.Error("the background video must follow its authored children")
	}
	home := string(files["site/index.html"])
	if i, j := strings.Index(home, `class="slideshow-dots"`), strings.LastIndex(home, `src="assets/clips/sea.webm"`); i < 0 || j <= i {
		t.Error("the slideshow background video must follow its track and dots")
	}
	if css := string(files["site/studiora.css"]); !strings.Contains(css, "prefers-reduced-motion: reduce") || !strings.Contains(css, ".studiora-background-video") {
		t.Error("the stylesheet must hide decorative video in reduced-motion mode")
	}
}

func TestS5CompatibilityKeepsBackgroundVideoOwnerPaths(t *testing.T) {
	d := loadStarter(t, "blank")
	d.Site = &design.Site{Icon: "assets/no-icon.svg"}
	d.Tokens.Body = map[string]string{"backgroundVideo": "assets/no-body.webm", "backgroundImage": "https://example.com/wall.png"}
	d.Pages[0].Nodes = []design.Node{
		{Type: design.NodeList, Props: map[string]string{"backgroundVideo": "assets/list.webm"}, Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "List"}}}},
		{Type: design.NodeSocialLinks, Props: map[string]string{"backgroundVideo": "assets/links.webm"}, Children: []design.Node{{Type: design.NodeSocialLink, Props: map[string]string{"service": "mail", "url": "mailto:a@example.com"}}}},
		{Type: design.NodeTable, Children: []design.Node{{Type: design.NodeTableRow, Props: map[string]string{"backgroundVideo": "assets/row.webm"}, Children: []design.Node{{Type: design.NodeTableCell, Props: map[string]string{"text": "Row"}}}}}},
	}
	src := ports.Source{Design: d}
	issues := (Target{}).Compatibility(src)
	want := map[string]string{"site.icon": "no-icon.svg", "tokens.body": "backgroundVideo", "page:home/0": "backgroundVideo",
		"page:home/1": "backgroundVideo", "page:home/2/0": "backgroundVideo"}
	for _, issue := range issues {
		if item, ok := want[issue.Path]; ok && strings.Contains(issue.Message, item) {
			delete(want, issue.Path)
		}
	}
	if len(want) != 0 {
		t.Errorf("missing %v in compatibility issues %v", want, issues)
	}
	files := compile(t, src).Files
	page := string(files["site/index.html"])
	if strings.Contains(page, "<video") || strings.Contains(page, `has-background-video`) || strings.Contains(page, `<link rel="icon"`) {
		t.Error("unavailable or structurally unsupported media must not produce broken markup")
	}
	css := string(files["site/studiora.css"])
	if !strings.Contains(css, `body:not(.has-background-video), body.has-background-video::before { background-image: url("https://example.com/wall.png");`) {
		t.Error("the body background image must still paint when its video is unavailable")
	}
}
