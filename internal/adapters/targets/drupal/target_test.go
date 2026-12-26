package drupal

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

func text(s string) design.Node {
	return design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": s}}
}

// website is a small site in two languages.
func website() ports.Source {
	var simple design.Document
	raw, err := starters.Designs.ReadFile("designs/simple.json")
	if err == nil {
		err = json.Unmarshal(raw, &simple)
	}
	if err != nil {
		panic(err)
	}
	d := &design.Document{
		Schema: 28,
		Tokens: simple.Tokens,
		Meta:   design.Meta{Name: `Kiln & "Clay"`, Description: "Pots", Author: "Sam Writer", Version: "2.1.0"},
		Pages: []design.Page{
			{ID: "home", Slug: "home", Title: "Start", Home: true, Status: design.PagePublished, Nodes: []design.Node{
				{Type: design.NodeImage, Props: map[string]string{"src": "assets/pot.png", "alt": "Pot"}},
				{Type: design.NodeSlideshow, Children: []design.Node{{Type: design.NodeSlide, Children: []design.Node{text("One")}}}},
				{Type: design.NodeButton, Props: map[string]string{"text": "Prices", "page": "prices"}},
			}},
			{ID: "en", Slug: "en-start", Title: "Welcome", Status: design.PagePublished, TranslationOf: "home", Language: "en", Nodes: []design.Node{text("Hello")}},
			{ID: "prices", Slug: "prices", Title: "Preise", Status: design.PagePublished, BelongsTo: "home", Nodes: []design.Node{text("Price {{ list }}")}},
			{ID: "secret", Slug: "secret", Title: "Entwurf", Status: design.PageDraft, Nodes: []design.Node{text("Not yet")}},
		},
		Parts: []design.Part{{ID: "site-header", Name: "Header", Area: design.AreaHeader, Nodes: []design.Node{
			{Type: design.NodeSiteTitle},
			{Type: design.NodeMenu, Props: map[string]string{"menu": "main"}},
			{Type: design.NodeLanguageSwitcher},
		}}},
		Templates: []design.Template{{ID: "index", Name: "Page", Nodes: []design.Node{
			{Type: design.NodePart, Props: map[string]string{"ref": "site-header"}}, {Type: design.NodePageTitle}, {Type: design.NodeContent}, text("Twig {{ here }} {% if %}"),
		}}},
		Menus: []design.Menu{{ID: "main", Name: "Main", Items: []design.MenuItem{
			{Label: "Start", Page: "home"}, {Label: "Preise", Page: "prices", Anchor: "list", Items: []design.MenuItem{{Label: "Shop", URL: "https://example.com/"}}},
		}}},
		Site: &design.Site{Language: "de", Locales: []design.ContentLocale{{Tag: "en", Label: "English"}}},
	}
	return ports.Source{Kind: project.KindSite, Slug: "kiln-clay", Design: d, Assets: map[string][]byte{"pot.png": []byte("png"), "spare.png": []byte("spare")}}
}

func compileSite(t *testing.T, src ports.Source) (theme, content export.Bundle, site siteFile) {
	t.Helper()
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if len(bundles) != 2 || bundles[0].Kind != export.KindTheme || bundles[1].Kind != export.KindContent {
		t.Fatalf("a website needs a theme and its content, got %d bundles", len(bundles))
	}
	theme, content = bundles[0], bundles[1]
	if err := json.Unmarshal(content.Files[content.Root+"/content/site.json"], &site); err != nil {
		t.Fatal(err)
	}
	return theme, content, site
}

func TestWebsiteBecomesDrupalContent(t *testing.T) {
	theme, content, site := compileSite(t, website())
	if theme.Root != "studiora_kiln_clay" || content.Root != "studiora_kiln_clay_content" {
		t.Fatalf("folders are %q and %q", theme.Root, content.Root)
	}
	if !site.Multilingual || len(site.Languages) != 2 || site.Languages[0].ID != "de" || site.Languages[1] != (siteLanguage{"en", "English", ""}) {
		t.Errorf("languages: %+v", site.Languages)
	}
	if len(site.Pages) != 3 {
		t.Fatalf("want the three published pages, got %d", len(site.Pages))
	}
	home, prices, en := site.Pages[0], site.Pages[1], site.Pages[2]
	if home.Path != "" || prices.Alias != "prices" || prices.BelongsTo != "home" || en.TranslationOf != "home" || en.Language != "en" || en.Path != "en" || en.Alias != "" {
		t.Errorf("addresses: %+v", site.Pages)
	}
	if len(home.Sections) != 3 || home.Sections[0].Code || !home.Sections[1].Code {
		t.Fatalf("each section is one item, and only a slideshow is edited as code: %+v", home.Sections)
	}
	if !strings.Contains(home.Sections[0].HTML, `src="@studiora@/assets/pot.png"`) || !strings.Contains(home.Sections[2].HTML, `href="@studiora@/prices"`) {
		t.Errorf("links do not follow the website: %+v", home.Sections)
	}
	if string(content.Files[content.Root+"/content/assets/pot.png"]) != "png" || len(site.Files) != 1 {
		t.Errorf("the module brings only the files that pages use: %v", site.Files)
	}
	items := site.Menus[0].Items
	if site.Menus[0].ID != "kiln-clay-main" || !items[0].Home || items[1].Anchor != "list" || items[1].Items[0].URL != "https://example.com/" {
		t.Errorf("menu: %+v", site.Menus)
	}
	header := site.Parts[0].Sections[0].HTML
	for _, place := range []string{"[studiora-site]", "[studiora-menu|kiln-clay-main", "[studiora-languages]"} {
		if site.Parts[0].Region != "part_site_header" || !strings.Contains(header, place) {
			t.Errorf("header lacks %s: %s", place, header)
		}
	}
	info := string(content.Files[content.Root+"/"+content.Root+".info.yml"])
	for _, line := range []string{`name: "Kiln \u0026 \"Clay\": pages and menus"`, "type: module", `version: "2.1.0"`, "core_version_requirement: '^11.4 || ^12'", "drupal:content_translation"} {
		if !strings.Contains(info, line) {
			t.Errorf("module details lack %q:\n%s", line, info)
		}
	}
}

func TestThemeShowsDrupalsContentInTheDesign(t *testing.T) {
	theme, _, _ := compileSite(t, website())
	file := func(name string) string { return string(theme.Files[path.Join(theme.Root, name)]) }
	page := file("templates/layout/page.html.twig")
	for _, want := range []string{"{{ page.highlighted }}", "{{ page.part_site_header }}", "{{ page.content }}", "{{ studiora['[studiora-title]'] }}", `<div class="studiora-page">`,
		"Twig {{ '{{' }} here }} {{ '{%' }} if %}"} {
		if !strings.Contains(page, want) {
			t.Errorf("page template lacks %q:\n%s", want, page)
		}
	}
	if file("templates/layout/page--studiora-index.html.twig") != page {
		t.Error("each layout needs its own template")
	}
	if !strings.Contains(file("parts/part_site_header.html"), "[studiora-menu|kiln-clay-main") {
		t.Error("without its module the theme must still show its header")
	}
	info := file(theme.Root + ".info.yml")
	for _, line := range []string{"type: theme", "description: \"Pots. A theme designed in Studiora for ", "By Sam Writer.\"", "screenshot: \"screenshot.jpg\"", `version: "2.1.0"`, "  part_site_header: \"Header\"", "  content:", theme.Root + "/global-styling"} {
		if !strings.Contains(info, line) {
			t.Errorf("theme details lack %q:\n%s", line, info)
		}
	}
	for _, name := range []string{"assets/pot.png", "assets/spare.png", "css/styles.css", "js/studiora-slideshow.js", theme.Root + ".theme", "includes/Fill.php"} {
		if file(name) == "" {
			t.Errorf("theme lacks %s", name)
		}
	}
	if !strings.Contains(file("css/styles.css"), ".studiora-page") {
		t.Error("page styles must follow the element that holds the page")
	}
}

func TestSourcesAreNamedAfterTheProject(t *testing.T) {
	theme, content, _ := compileSite(t, website())
	placeholder := regexp.MustCompile(`STUDIORA_(THEME|MODULE|REQUIREMENTS|CONTACT)`)
	for _, b := range []export.Bundle{theme, content} {
		for name, raw := range b.Files {
			if placeholder.MatchString(name) || placeholder.Match(raw) {
				t.Errorf("%s keeps a placeholder", name)
			}
		}
	}
	if _, ok := content.Files[content.Root+"/src/Install/Requirements/StudioraKilnClayContentRequirements.php"]; !ok {
		t.Error("Drupal finds the check for the theme only under the module's name in camel case")
	}
}

func TestThemeProjectExportsOnlyATheme(t *testing.T) {
	src := website()
	src.Kind = project.KindTheme
	bundles, err := (Target{}).Compile(src)
	if err != nil || len(bundles) != 1 || bundles[0].Kind != export.KindTheme {
		t.Fatalf("theme project: %d bundles, %v", len(bundles), err)
	}
	reports := map[string]string{}
	for _, issue := range (Target{}).Compatibility(src) {
		reports[issue.Path] = issue.Disposition
	}
	for _, left := range []string{"page:home", "menu:main"} {
		if reports[left] != "omitted" {
			t.Errorf("does not say that %s is left out", left)
		}
	}
}

func TestEveryStarterExports(t *testing.T) {
	names, err := starters.Designs.ReadDir("designs")
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range names {
		if path.Ext(entry.Name()) != ".json" {
			continue
		}
		t.Run(entry.Name(), func(t *testing.T) {
			raw, err := starters.Designs.ReadFile("designs/" + entry.Name())
			if err != nil {
				t.Fatal(err)
			}
			var d design.Document
			if err := json.Unmarshal(raw, &d); err != nil {
				t.Fatal(err)
			}
			_, _, site := compileSite(t, ports.Source{Kind: project.KindSite, Slug: "starter", Design: &d})
			if len(site.Pages) != len(d.Pages) || len(site.Menus) != len(d.Menus) || len(site.Parts) != len(d.Parts) {
				t.Errorf("exports %d of %d pages, %d of %d menus, %d of %d parts", len(site.Pages), len(d.Pages), len(site.Menus), len(d.Menus), len(site.Parts), len(d.Parts))
			}
		})
	}
}

func TestCompileRefusesWhatItCannotDo(t *testing.T) {
	for name, change := range map[string]func(*ports.Source){
		"plugin":    func(s *ports.Source) { s.Kind = project.KindPlugin },
		"no design": func(s *ports.Source) { s.Design = nil },
		"bad slug":  func(s *ports.Source) { s.Slug = "../x" },
	} {
		src := website()
		change(&src)
		if _, err := (Target{}).Compile(src); err == nil {
			t.Errorf("%s: want an error", name)
		}
	}
}

func TestLivePreviewSeesEveryChange(t *testing.T) {
	mark := func(src ports.Source) string {
		t.Helper()
		src.Live = true
		bundles, err := (Target{}).Compile(src)
		if err != nil {
			t.Fatal(err)
		}
		last := bundles[len(bundles)-1]
		paths := last.Paths()
		if len(paths) != 1 || paths[0] != "version/build" {
			t.Fatalf("the last bundle holds %v, want the mark", paths)
		}
		for _, b := range bundles[:len(bundles)-1] {
			for _, p := range b.Paths() {
				if p >= paths[0] {
					t.Errorf("%s is written after the mark", p)
				}
			}
		}
		return string(last.Files[paths[0]])
	}
	first := mark(website())
	if again := mark(website()); again != first {
		t.Error("the same design counts as a change")
	}
	word := website()
	word.Design.Pages[2].Nodes[0].Props["text"] = "New price"
	picture := website()
	picture.Assets["pot.png"] = []byte("new")
	if mark(word) == first || mark(picture) == first {
		t.Error("a change is not seen")
	}
	theme := website()
	theme.Kind = project.KindTheme
	mark(theme)
	theme.Live = true
	if bundles, err := (Target{}).Compile(theme); err != nil || len(bundles) != 3 {
		t.Fatalf("a theme's preview has %d bundles (%v), want its example pages too", len(bundles), err)
	}
	bundles, err := (Target{}).Compile(website())
	if err != nil || len(bundles) != 2 {
		t.Fatalf("an export has %d bundles (%v), want the theme and the content", len(bundles), err)
	}
}

func TestCompatibilityNamesWhatChanges(t *testing.T) {
	src := website()
	d := src.Design
	d.Pages[0].Nodes = []design.Node{
		{Type: design.NodeContactForm},
		{Type: design.NodeForm, Children: []design.Node{{Type: design.NodeFormField}}},
		{Type: design.NodePublishedPageList},
	}
	d.Templates = append(d.Templates, design.Template{ID: "single", Nodes: []design.Node{{Type: design.NodePostTitle}}})
	d.Site.Storefront = &design.StorefrontLayouts{Catalog: "index"}
	d.Site.SEO = &design.SiteSEO{BaseURL: "https://example.test/"}
	want := map[string]string{
		"target:drupal": "", "page:home/0": "", "page:home/1": "fallback", "page:home/2": "fallback",
		"template:single/0": "omitted", "page:secret": "omitted", "site.storefront": "omitted", "site.seo.baseUrl": "fallback",
	}
	got := map[string]bool{}
	for _, issue := range (Target{}).Compatibility(src) {
		if disposition, ok := want[issue.Path]; ok && issue.Message != "" && issue.Disposition == disposition {
			got[issue.Path] = true
		}
	}
	for at := range want {
		if !got[at] {
			t.Errorf("no report at %s", at)
		}
	}
	if (Target{}).Compatibility(ports.Source{}) != nil {
		t.Error("nothing to report without a design")
	}
}
