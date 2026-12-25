package html

import (
	"encoding/json"
	"path"
	"regexp"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func loadStarter(t testing.TB, name string) *design.Document {
	t.Helper()
	raw, err := starters.Designs.ReadFile("designs/" + name + ".json")
	if err != nil {
		t.Fatal(err)
	}
	var d design.Document
	if err := json.Unmarshal(raw, &d); err != nil {
		t.Fatal(err)
	}
	return &d
}

func compile(t *testing.T, src ports.Source) export.Bundle {
	t.Helper()
	if src.Kind == "" {
		src.Kind = project.KindSite
	}
	if src.Slug == "" {
		src.Slug = "site"
	}
	bundles, err := Target{}.Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if len(bundles) != 1 || bundles[0].Kind != export.KindSite {
		t.Fatalf("bundles = %+v", bundles)
	}
	return bundles[0]
}

var linkRe = regexp.MustCompile(`(?:href|src)="([^"]*)"`)

// TestLinksResolve follows every relative link of every page and asserts it
// lands on a file in the bundle.
func TestLinksResolve(t *testing.T) {
	for _, name := range []string{"blank", "simple"} {
		t.Run(name, func(t *testing.T) {
			d := loadStarter(t, name)
			b := compile(t, ports.Source{Name: "Acme", Design: d})
			pages := 0
			for file, data := range b.Files {
				if !strings.HasSuffix(file, ".html") {
					continue
				}
				pages++
				dir := path.Dir(file)
				for _, m := range linkRe.FindAllStringSubmatch(string(data), -1) {
					href := m[1]
					if href == "#main" || strings.Contains(href, ":") || strings.HasPrefix(href, "/") {
						continue
					}
					target := path.Join(dir, href)
					if strings.HasSuffix(href, "/") || href == "./" {
						target = path.Join(target, "index.html")
					}
					if _, ok := b.Files[target]; !ok {
						t.Errorf("%s: link %q → %s not in bundle", file, href, target)
					}
				}
			}
			if pages != len(d.Pages) {
				t.Errorf("pages = %d, want %d", pages, len(d.Pages))
			}
		})
	}
}

func TestPageStructure(t *testing.T) {
	d := loadStarter(t, "simple")
	b := compile(t, ports.Source{Name: "Acme", Design: d})
	home := string(b.Files["site/index.html"])
	for _, want := range []string{"<!DOCTYPE html>", `<meta name="viewport"`, `<main id="main"`, `href="#main"`, "<header", "<footer", `<nav class="menu overlay-mobile"`, `href="studiora.css"`} {
		if !strings.Contains(home, want) {
			t.Errorf("home lacks %q", want)
		}
	}
	about := string(b.Files["site/about/index.html"])
	if !strings.Contains(about, `href="../studiora.css"`) || !strings.Contains(about, `aria-current="page"`) {
		t.Error("about page: wrong stylesheet path or no current menu item")
	}
	if strings.Contains(home, "data-studiora") {
		t.Error("export must not carry preview marks")
	}
}

func TestPageLandmarks(t *testing.T) {
	for _, starter := range []string{"blank", "simple"} {
		t.Run(starter, func(t *testing.T) {
			d := loadStarter(t, starter)
			b := compile(t, ports.Source{Design: d, Preview: true})
			for filename, data := range b.Files {
				if !strings.HasSuffix(filename, ".html") {
					continue
				}
				html := string(data)
				for _, landmark := range []string{"<main ", "<header ", "<footer "} {
					if n := strings.Count(html, landmark); n != 1 {
						t.Errorf("%s: %d occurrences of %q, want one", filename, n, landmark)
					}
				}
				mainStart := strings.Index(html, `<main id="main"`)
				mainEnd := strings.Index(html, "</main>")
				if !strings.Contains(html, `<main id="main" class="page-main" tabindex="-1">`) {
					t.Errorf("%s: skip target cannot receive focus", filename)
				}
				for _, marker := range []string{`class="content is-constrained"`, "<h1"} {
					if i := strings.Index(html, marker); mainStart < 0 || i < mainStart || i > mainEnd {
						t.Errorf("%s: %q outside the skip link's main landmark", filename, marker)
					}
				}
				scope := "page:"
				if strings.HasPrefix(filename, path.Join(b.Root, design.PreviewPosts)+"/") {
					scope = "template:index/"
				}
				if !strings.Contains(html, `data-studiora="`+scope) {
					t.Errorf("%s: missing %s node selection marks", filename, scope)
				}
			}
		})
	}
}

func TestTemplateLandmarksWithNestedGroups(t *testing.T) {
	d := loadStarter(t, "blank")
	d.Parts[0].Nodes = []design.Node{{Type: design.NodeGroup, Children: d.Parts[0].Nodes}}
	for i := range d.Templates {
		if d.Templates[i].ID != "page" {
			continue
		}
		d.Templates[i].Nodes = []design.Node{
			d.Templates[i].Nodes[0],
			{Type: design.NodeGroup, Props: map[string]string{"tag": "header"}, Children: []design.Node{
				{Type: design.NodePageTitle}, {Type: design.NodeContent},
			}},
		}
	}
	html := string(compile(t, ports.Source{Design: d}).Files["site/index.html"])
	start, end := strings.Index(html, `<main id="main"`), strings.Index(html, "</main>")
	content := strings.Index(html, "Start building here.")
	if start < 0 || end <= start || content <= start || content >= end {
		t.Errorf("template content is outside the skip target:\n%s", html)
	}
	if strings.Contains(html, `<header class="part part-header"`) {
		t.Errorf("part wrapper duplicates a landmark inside a layout group:\n%s", html)
	}
}

func TestPreviewMarksAndDrafts(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[1].Status = design.PageDraft
	exp := compile(t, ports.Source{Design: d})
	if _, ok := exp.Files["site/"+d.Pages[1].Slug+"/index.html"]; ok {
		t.Error("draft page exported")
	}
	if issues := (Target{}).Compatibility(ports.Source{Design: d}); len(issues) != 1 {
		t.Errorf("issues = %v", issues)
	}
	pre := compile(t, ports.Source{Design: d, Preview: true})
	if _, ok := pre.Files["site/"+d.Pages[1].Slug+"/index.html"]; !ok {
		t.Error("draft page missing from preview")
	}
	home := string(pre.Files["site/index.html"])
	for _, want := range []string{`data-studiora="template:front-page/0"`, `data-studiora="part:header/0"`, `data-studiora="page:home/0"`} {
		if !strings.Contains(home, want) {
			t.Errorf("preview lacks %s", want)
		}
	}
}

func TestEscaping(t *testing.T) {
	d := loadStarter(t, "blank")
	d.Pages[0].Title = `<b>"x"</b>`
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": `<script>alert(1)</script>`}})
	home := string(compile(t, ports.Source{Name: `A & <B>`, Design: d}).Files["site/index.html"])
	if strings.Contains(home, "<script>") || strings.Contains(home, "<b>") || strings.Contains(home, "A & <B>") {
		t.Errorf("unescaped output:\n%s", home)
	}
}

func TestAssets(t *testing.T) {
	d := loadStarter(t, "blank")
	b := compile(t, ports.Source{Design: d, Assets: map[string][]byte{
		"logo.png": {1}, "img/a.jpg": {2}, "../evil": {3}, "/abs": {4}, ".DS_Store": {5},
	}})
	if b.Files["site/assets/logo.png"] == nil || b.Files["site/assets/img/a.jpg"] == nil {
		t.Error("assets missing")
	}
	for p := range b.Files {
		if strings.Contains(p, "evil") || strings.Contains(p, "abs") || strings.Contains(p, "DS_Store") {
			t.Errorf("unsafe asset %s exported", p)
		}
	}
}

func TestStylesheet(t *testing.T) {
	d := loadStarter(t, "simple")
	css := stylesheet(d, false, nil)
	for _, want := range []string{"--color-accent: #3858e9", "--font-heading:", "@media (min-width: 782px)", "--heading-font: var(--font-heading)", "font-family: var(--heading-font)"} {
		if !strings.Contains(css, want) {
			t.Errorf("css lacks %q", want)
		}
	}
}

func TestRejects(t *testing.T) {
	if _, err := (Target{}).Compile(ports.Source{Kind: project.KindPlugin}); err == nil {
		t.Error("plugin accepted")
	}
	d := loadStarter(t, "blank")
	d.Schema = 99
	if _, err := (Target{}).Compile(ports.Source{Kind: project.KindSite, Design: d}); err == nil {
		t.Error("invalid design accepted")
	}
}

func TestAButtonOpensASectionOnlyOnAPublishedPage(t *testing.T) {
	doc := loadStarter(t, "simple")
	doc.Schema = design.AuthoringControlsSchemaVersion
	doc.Pages[0].Nodes = []design.Node{
		{Type: design.NodeButton, Props: map[string]string{"text": "Fees", "page": "about", "pageAnchor": "fees"}},
		{Type: design.NodeColumns, Props: map[string]string{"gap": "8px"}, Children: []design.Node{{Type: design.NodeColumn}, {Type: design.NodeColumn}}},
	}
	page := func() string {
		return string(compile(t, ports.Source{Design: doc}).Files["site/index.html"])
	}
	got := page()
	for _, want := range []string{`href="about/#fees"`, `style="gap:8px"`} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %s in\n%s", want, got)
		}
	}
	for i := range doc.Pages {
		if doc.Pages[i].ID == "about" {
			doc.Pages[i].Status = design.PageDraft
		}
	}
	if got := page(); strings.Contains(got, "#fees") {
		t.Errorf("a draft page is not published, so nothing can open its section:\n%s", got)
	}
}
