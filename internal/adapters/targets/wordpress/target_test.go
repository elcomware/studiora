package wordpress

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func loadStarter(t *testing.T, name string) *design.Document {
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

func compileStarterTheme(t *testing.T, d *design.Document) export.Bundle {
	t.Helper()
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Name: "My Site", Slug: "my-site", Version: "1.2.0", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	if len(bundles) != 1 || bundles[0].Kind != export.KindTheme || bundles[0].Root != "my-site" {
		t.Fatalf("bundles = %+v", bundles)
	}
	return bundles[0]
}

var blockComment = regexp.MustCompile(`<!-- (/?)wp:([a-z0-9-]+)(?: (\{.*?\}))? (/?)-->`)

// checkBlocks asserts that block comments nest correctly and that every
// attribute object is valid JSON.
func checkBlocks(t *testing.T, name, markup string) {
	t.Helper()
	var stack []string
	for _, m := range blockComment.FindAllStringSubmatch(markup, -1) {
		closing, block, attrs, void := m[1] == "/", m[2], m[3], m[4] == "/"
		if attrs != "" {
			var v map[string]any
			if err := json.Unmarshal([]byte(attrs), &v); err != nil {
				t.Errorf("%s: wp:%s attrs %q: %v", name, block, attrs, err)
			}
		}
		switch {
		case void:
		case closing:
			if len(stack) == 0 || stack[len(stack)-1] != block {
				t.Fatalf("%s: unexpected close of %s (open: %v)", name, block, stack)
			}
			stack = stack[:len(stack)-1]
		default:
			stack = append(stack, block)
		}
	}
	if len(stack) != 0 {
		t.Fatalf("%s: unclosed blocks %v", name, stack)
	}
}

func TestCompileStarters(t *testing.T) {
	for _, name := range []string{"blank", "simple"} {
		t.Run(name, func(t *testing.T) {
			d := loadStarter(t, name)
			b := compileStarterTheme(t, d)
			for _, f := range ThemeRequired {
				if _, ok := b.Files["my-site/"+f]; !ok {
					t.Errorf("missing %s", f)
				}
			}
			for _, p := range d.Parts {
				if _, ok := b.Files["my-site/parts/"+p.ID+".html"]; !ok {
					t.Errorf("missing part %s", p.ID)
				}
			}
			for p, data := range b.Files {
				if strings.HasSuffix(p, ".html") {
					checkBlocks(t, p, string(data))
				}
			}
			style := string(b.Files["my-site/style.css"])
			for _, want := range []string{"Theme Name: My Site", "Version: 1.2.0", "Text Domain: my-site"} {
				if !strings.Contains(style, want) {
					t.Errorf("style.css lacks %q", want)
				}
			}
			var tj map[string]any
			if err := json.Unmarshal(b.Files["my-site/theme.json"], &tj); err != nil {
				t.Fatal(err)
			}
			if tj["version"].(float64) != 3 {
				t.Errorf("theme.json version = %v", tj["version"])
			}
			if n := len(tj["templateParts"].([]any)); n != len(d.Parts) {
				t.Errorf("templateParts = %d, want %d", n, len(d.Parts))
			}
		})
	}
}

func TestThemeJSONDesignDefaults(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Base = design.Base{Background: "muted", Text: "accent", Font: "heading", HeadingFont: "body", LineHeight: "1.8"}
	d.Tokens.ContentWidth = "43rem"
	d.Tokens.WideWidth = "72rem"
	var doc map[string]any
	b := compileStarterTheme(t, d)
	if err := json.Unmarshal(b.Files["my-site/theme.json"], &doc); err != nil {
		t.Fatal(err)
	}
	assertThemeJSON(t, doc, map[string]any{
		"settings.layout.contentSize":                                           "43rem",
		"settings.layout.wideSize":                                              "72rem",
		"settings.typography.fluid":                                             false,
		"settings.typography.defaultFontSizes":                                  false,
		"styles.color.background":                                               "var(--wp--preset--color--muted)",
		"styles.color.text":                                                     "var(--wp--preset--color--accent)",
		"styles.typography.fontFamily":                                          "var(--wp--preset--font-family--heading)",
		"styles.typography.fontSize":                                            "var(--wp--preset--font-size--medium)",
		"styles.typography.lineHeight":                                          "1.8",
		"styles.spacing.blockGap":                                               "1.5rem",
		"styles.blocks.core/paragraph.spacing.margin.top":                       nil,
		"styles.blocks.core/paragraph.spacing.margin.bottom":                    "0",
		"styles.blocks.core/site-title.spacing.margin.top":                      nil,
		"styles.blocks.core/site-title.spacing.margin.bottom":                   "0",
		"styles.elements.heading.typography.fontFamily":                         "var(--wp--preset--font-family--body)",
		"styles.elements.heading.typography.lineHeight":                         "1.2",
		"styles.elements.h1.typography.fontSize":                                "var(--wp--preset--font-size--huge)",
		"styles.elements.h2.typography.fontSize":                                "var(--wp--preset--font-size--large)",
		"styles.elements.h3.typography.fontSize":                                "var(--wp--preset--font-size--medium)",
		"styles.elements.link.color.text":                                       "inherit",
		"styles.elements.link.typography.textDecoration":                        "underline",
		"styles.elements.button.typography.fontFamily":                          "var(--wp--preset--font-family--heading)",
		"styles.elements.button.typography.fontSize":                            "var(--wp--preset--font-size--medium)",
		"styles.elements.button.typography.textAlign":                           "center",
		"styles.elements.button.color.background":                               "var(--wp--preset--color--accent)",
		"styles.elements.button.color.text":                                     "var(--wp--preset--color--muted)",
		"styles.elements.button.border.color":                                   "var(--wp--preset--color--accent)",
		"styles.elements.button.border.radius":                                  "4px",
		"styles.elements.button.spacing.padding.top":                            ".6em",
		"styles.elements.button.spacing.padding.left":                           "1.2em",
		"styles.blocks.core/button.variations.outline.border.radius":            "4px",
		"styles.blocks.core/button.variations.outline.color.text":               "currentColor",
		"styles.blocks.core/site-title.typography.fontFamily":                   "var(--wp--preset--font-family--heading)",
		"styles.blocks.core/site-title.typography.fontSize":                     "var(--wp--preset--font-size--large)",
		"styles.blocks.core/site-title.typography.lineHeight":                   "1.8",
		"styles.blocks.core/site-title.elements.link.typography.textDecoration": "none",
		"styles.blocks.core/navigation.typography.fontFamily":                   "var(--wp--preset--font-family--heading)",
		"styles.blocks.core/navigation.elements.link.color.text":                "inherit",
		"styles.blocks.core/navigation.elements.link.typography.textDecoration": "none",
	})
}

func TestThemeJSONDesignFallbacks(t *testing.T) {
	d := loadStarter(t, "blank")
	d.Tokens.FontSizes = nil
	d.Tokens.Base.LineHeight = ""
	var doc map[string]any
	b := compileStarterTheme(t, d)
	if err := json.Unmarshal(b.Files["my-site/theme.json"], &doc); err != nil {
		t.Fatal(err)
	}
	assertThemeJSON(t, doc, map[string]any{
		"styles.typography.fontSize":                        "1rem",
		"styles.typography.lineHeight":                      "1.6",
		"styles.elements.heading.typography.fontFamily":     "var(--wp--preset--font-family--body)",
		"styles.elements.h1.typography.fontSize":            "1.5rem",
		"styles.elements.h6.typography.fontSize":            ".875rem",
		"styles.blocks.core/site-title.typography.fontSize": "1.5rem",
	})
}

func assertThemeJSON(t *testing.T, doc map[string]any, expected map[string]any) {
	t.Helper()
	for key, want := range expected {
		var value any = doc
		for _, part := range strings.Split(key, ".") {
			object, _ := value.(map[string]any)
			value = object[part]
		}
		if value != want {
			t.Errorf("%s = %v, want %v", key, value, want)
		}
	}
}

func TestSiteTitleBlockLevel(t *testing.T) {
	d := loadStarter(t, "blank")
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeSiteTitle, Props: map[string]string{"level": "1"}})
	b := compileStarterTheme(t, d)
	out := string(b.Files["my-site/parts/header.html"])
	for _, want := range []string{`wp:site-title {"level":0}`, `wp:site-title {"level":1}`} {
		if !strings.Contains(out, want) {
			t.Errorf("header missing site title block %s: %s", want, out)
		}
	}
}

func TestStackBlockLayout(t *testing.T) {
	for _, tc := range []struct {
		justify           string
		verticalAlignment string
	}{
		// No justify: no verticalAlignment, so WordPress writes no
		// justify-content and the stack keeps the default, as on the canvas
		// (the fidelity gate compared "normal" with an explicit start).
		{"", ""}, {"start", "top"}, {"center", "center"}, {"end", "bottom"}, {"space-between", "space-between"},
	} {
		t.Run(tc.justify, func(t *testing.T) {
			d := loadStarter(t, "blank")
			d.Parts[0].Nodes = []design.Node{{Type: design.NodeGroup, Props: map[string]string{
				"layout": "stack", "justify": tc.justify,
			}}}
			b := compileStarterTheme(t, d)
			out := string(b.Files["my-site/parts/header.html"])
			match := blockComment.FindStringSubmatch(out)
			if len(match) < 4 {
				t.Fatalf("missing block attributes: %s", out)
			}
			var attrs map[string]any
			if err := json.Unmarshal([]byte(match[3]), &attrs); err != nil {
				t.Fatal(err)
			}
			want := map[string]any{
				"layout.type":           "flex",
				"layout.orientation":    "vertical",
				"layout.flexWrap":       "nowrap",
				"layout.justifyContent": "stretch",
			}
			if tc.verticalAlignment != "" {
				want["layout.verticalAlignment"] = tc.verticalAlignment
			} else if l, _ := attrs["layout"].(map[string]any); l != nil {
				if _, has := l["verticalAlignment"]; has {
					t.Errorf("verticalAlignment written for an unset justify: %v", l)
				}
			}
			assertThemeJSON(t, attrs, want)
		})
	}
}

func TestMenuInlinesLinks(t *testing.T) {
	d := loadStarter(t, "simple")
	b := compileStarterTheme(t, d)
	var all strings.Builder
	for _, p := range b.Paths() {
		all.Write(b.Files[p])
	}
	if !strings.Contains(all.String(), "wp:navigation-link") {
		t.Error("menu links are not inlined")
	}
	if !strings.Contains(all.String(), `"url":"/about/"`) {
		t.Error("page link not resolved to permalink")
	}
}

func TestAttributeEscaping(t *testing.T) {
	got := attrJSON(map[string]any{"label": `a--b <c> "d" & e`})
	for _, bad := range []string{"--", "<", ">", `\"`, "&"} {
		if strings.Contains(got, bad) {
			t.Errorf("attrs %s contain %q", got, bad)
		}
	}
	var v map[string]string
	if err := json.Unmarshal([]byte(strings.TrimSpace(got)), &v); err != nil || v["label"] != `a--b <c> "d" & e` {
		t.Fatalf("round trip: %v %q", err, v["label"])
	}
}

func TestTextIsEscaped(t *testing.T) {
	d := loadStarter(t, "blank")
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "<script>x</script>"}})
	b := compileStarterTheme(t, d)
	out := string(b.Files["my-site/parts/"+d.Parts[0].ID+".html"])
	if strings.Contains(out, "<script>") || !strings.Contains(out, "&lt;script&gt;") {
		t.Errorf("text not escaped: %s", out)
	}
}

func TestCompileRejectsInvalidDesign(t *testing.T) {
	d := loadStarter(t, "blank")
	d.Templates = nil
	if _, err := (Target{}).Compile(ports.Source{Kind: project.KindTheme, Slug: "x", Design: d}); err == nil {
		t.Fatal("want validation error")
	}
}

func TestCompatibility(t *testing.T) {
	d := loadStarter(t, "simple")
	if issues := (Target{}).Compatibility(ports.Source{Kind: project.KindTheme, Design: d}); len(issues) != 0 {
		t.Errorf("theme issues = %v", issues)
	}
	if issues := (Target{}).Compatibility(ports.Source{Kind: project.KindSite, Design: d}); len(issues) != 1 {
		t.Errorf("site issues = %v", issues)
	}
	// Asset images compile (assets_test.go); only names WordPress cannot
	// ship are reported.
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeImage, Props: map[string]string{"src": "assets/logo.png"}})
	if issues := (Target{}).Compatibility(ports.Source{Kind: project.KindTheme, Design: d}); len(issues) != 0 {
		t.Errorf("a shippable asset image is reported: %v", issues)
	}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeImage, Props: map[string]string{"src": "assets/Logo Big.png"}})
	if issues := (Target{}).Compatibility(ports.Source{Kind: project.KindTheme, Design: d}); len(issues) != 1 {
		t.Errorf("asset image issues = %v", issues)
	}
	// A video in a folder with a mixed-case name (both allowed by the
	// contract) cannot ship either: its src and poster are each reported.
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeVideo,
		Props: map[string]string{"src": "assets/clips/Demo.WEBM", "poster": "assets/Poster.png"}})
	issues := (Target{}).Compatibility(ports.Source{Kind: project.KindTheme, Design: d})
	var video []string
	for _, i := range issues {
		if strings.Contains(i.Message, "(src)") || strings.Contains(i.Message, "(poster)") {
			video = append(video, i.Message)
		}
	}
	if len(video) != 3 || !strings.Contains(video[1], `"assets/Poster.png" (poster)`) || !strings.Contains(video[2], `"assets/clips/Demo.WEBM" (src)`) {
		t.Errorf("video asset issues = %v", video)
	}
}

// Found by Codex on a live page: pages were not walked, and paragraph text
// starting with "assets/" was taken for a file.
func TestCompatibilityPagesAndText(t *testing.T) {
	d := loadStarter(t, "simple")
	home := &d.Pages[0]
	home.Nodes = append(home.Nodes,
		design.Node{Type: design.NodeVideo, Props: map[string]string{"src": "assets/clips/Demo.WEBM"}},
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "assets/Chapter One"}})
	var got []string
	for _, i := range (Target{}).Compatibility(ports.Source{Kind: project.KindTheme, Design: d}) {
		got = append(got, i.Path+" "+i.Message)
	}
	want := fmt.Sprintf("page:%s/%d", home.ID, len(home.Nodes)-2)
	if len(got) != 1 || !strings.HasPrefix(got[0], want+" ") || !strings.Contains(got[0], "Demo.WEBM") {
		t.Errorf("issues = %v, want one for the video at %s", got, want)
	}
}

func TestCompilePlugin(t *testing.T) {
	src := ports.Source{Kind: project.KindPlugin, Slug: "my-plugin", Files: map[string][]byte{
		"plugin.php": []byte("<?php"), "src/block.json": []byte("{}"), ".DS_Store": nil,
	}}
	bundles, err := Target{}.Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	b := bundles[0]
	if b.Kind != export.KindPlugin || len(b.Files) != 2 || b.Files["my-plugin/plugin.php"] == nil {
		t.Fatalf("bundle = %+v", b.Paths())
	}
	if _, err := (Target{}).Compile(ports.Source{Kind: project.KindPlugin, Slug: "x", Files: map[string][]byte{}}); err == nil {
		t.Fatal("want error for missing plugin.php")
	}
}

func TestInfo(t *testing.T) {
	i := Target{}.Info()
	if i.ID != ID || !i.Supports(project.KindPlugin) || !i.Supports(project.KindSite) || !i.Live {
		t.Fatalf("info = %+v", i)
	}
}
