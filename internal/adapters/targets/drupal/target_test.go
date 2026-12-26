package drupal

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func TestDrupalTargetMakesThemeOnlyScopeClearBeforeExport(t *testing.T) {
	info := (Target{}).Info()
	if !info.ExportOnly || !strings.Contains(info.Description, "Theme only") || !strings.Contains(info.Description, "Pages and menus are not in it, so you make those in Drupal.") {
		t.Fatalf("export choice does not disclose the theme-only scope: exportOnly=%v description=%q", info.ExportOnly, info.Description)
	}
}

func TestDrupalThemeBundleUsesNativeRegionsAndLocalAssets(t *testing.T) {
	raw, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var d design.Document
	if err := json.Unmarshal(raw, &d); err != nil {
		t.Fatal(err)
	}
	d.Meta.Name = "Studio : `Design` {{ authored }}"
	d.Tokens.Body = map[string]string{"padding@mobile": "0.75rem"}
	src := ports.Source{Kind: project.KindTheme, Design: &d, Slug: "studio-theme", Assets: map[string][]byte{"local-logo.svg": []byte("<svg/>")}}
	bs, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if len(bs) != 1 || bs[0].Kind != export.KindTheme || bs[0].Root != "studiora_studio_theme" {
		t.Fatalf("unexpected Drupal bundle: %#v", bs)
	}
	b := bs[0]
	p := b.Root + "/"
	for _, file := range []string{b.Root + ".info.yml", b.Root + ".libraries.yml", "css/styles.css", "templates/layout/page.html.twig", "assets/local-logo.svg"} {
		if len(b.Files[p+file]) == 0 {
			t.Errorf("theme did not ship %s", file)
		}
	}
	if !strings.Contains(string(b.Files[p+"css/styles.css"]), "@media (width < 600px) {\n  body { padding: 0.75rem; }") {
		t.Error("Drupal theme dropped the mobile-only body padding")
	}
	info := string(b.Files[p+b.Root+".info.yml"])
	page := string(b.Files[p+"templates/layout/page.html.twig"])
	for _, text := range []string{"core_version_requirement:", "type: theme", "primary_menu:", "content:", "global-styling"} {
		if !strings.Contains(info, text) {
			t.Errorf("metadata lacks %q", text)
		}
	}
	for _, text := range []string{"{{ page.content }}", "{{ page.primary_menu }}", "{{ page.header }}", "{{ page.footer }}"} {
		if !strings.Contains(page, text) {
			t.Errorf("Twig lacks native region %q", text)
		}
	}
	if strings.Contains(page, d.Meta.Name) || bytes.Contains(b.Files[p+"css/styles.css"], []byte("://fonts.")) {
		t.Fatal("theme inserted authored Twig or external font service")
	}
	src.Kind = project.KindSite
	if fromSite, err := (Target{}).Compile(src); err != nil || len(fromSite) != 1 || fromSite[0].Kind != export.KindTheme {
		t.Fatalf("website should export only a Drupal theme, got %d bundles and %v", len(fromSite), err)
	}
	src.Live = true
	if _, err := (Target{}).Compile(src); err == nil {
		t.Fatal("theme exporter must not imply live preview")
	}
}

func TestDrupalReportsDesignSettingsTheThemeCannotInstall(t *testing.T) {
	var d design.Document
	src := ports.Source{Kind: project.KindTheme, Design: &d, Slug: "studio-theme"}
	wanted := []string{"site.language", "site.direction", "site.icon", "site.thumbnail", "tokens.scrollToTop", "tokens.scrollToTopStyle"}

	for _, issue := range (Target{}).Compatibility(src) {
		for _, absent := range wanted {
			if issue.Path == absent {
				t.Errorf("reported unset setting %s", absent)
			}
		}
	}

	d.Site = &design.Site{
		Language: "fr-CA", Direction: "rtl",
		Icon: "assets/mark.svg", Thumbnail: "assets/thumbnail.png",
	}
	d.Tokens.ScrollToTop = true
	d.Tokens.ScrollToTopStyle = "outline"
	byPath := make(map[string]string)
	for _, issue := range (Target{}).Compatibility(src) {
		if _, duplicate := byPath[issue.Path]; duplicate {
			t.Errorf("reported setting %s more than once", issue.Path)
		}
		byPath[issue.Path] = issue.Message
	}
	for _, key := range wanted {
		if strings.TrimSpace(byPath[key]) == "" {
			t.Errorf("theme silently drops configured %s", key)
		}
	}
}

func TestDrupalReportsFAQAsOmittedContent(t *testing.T) {
	d := &design.Document{Pages: []design.Page{{ID: "home", Nodes: []design.Node{{Type: design.NodeGroup,
		Props: map[string]string{"sectionCategory": "faq", "sectionFrame": "stack", "faqMode": "single"}}}}}}
	for _, issue := range (Target{}).Compatibility(ports.Source{Design: d}) {
		if issue.Path == "page:home/0" && issue.Disposition == "omitted" && strings.Contains(issue.Message, "FAQ") {
			return
		}
	}
	t.Fatal("Drupal omitted the FAQ content without naming its behavior or structured data")
}

func TestDrupalReportsThatAuthoredMarkerAppearanceIsThemeOnly(t *testing.T) {
	n := design.Node{Type: design.NodeList, Props: map[string]string{"markerGap": "wide"}}
	d := &design.Document{Pages: []design.Page{{ID: "home", Nodes: []design.Node{n}}}}
	for _, issue := range (Target{}).Compatibility(ports.Source{Kind: project.KindSite, Design: d}) {
		if issue.Path == "page:home/0" && issue.Code == "list-marker-theme-only" && issue.Disposition == "omitted" && strings.Contains(issue.Message, "spacing") {
			return
		}
	}
	t.Fatal("theme-only export did not disclose its omitted authored list appearance")
}
