package wordpress

import (
	"encoding/json"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/slideshow"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestSidebarSlideshowAndAreas(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts = append(d.Parts, design.Part{ID: "side", Name: "Side notes", Area: design.AreaSidebar, Nodes: []design.Node{
		{Type: design.NodeArea, Props: map[string]string{"name": "side-widgets", "label": "Sidebar widgets"}, Children: []design.Node{
			{Type: design.NodeParagraph, Props: map[string]string{"text": "Default widget"}},
		}},
	}})
	var page string
	for i := range d.Templates {
		if d.Templates[i].ID == "page" {
			d.Templates[i].Sidebar = &design.TemplateSidebar{Part: "side", Side: "left"}
			page = d.Templates[i].ID
		}
	}
	if page == "" {
		t.Fatal("simple has no page template")
	}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeSlideshow, Props: map[string]string{"arrows": "hide"},
		Children: []design.Node{
			{Type: design.NodeSlide, Children: []design.Node{{Type: design.NodeHeading, Props: map[string]string{"text": "One"}}}},
			{Type: design.NodeSlide, Children: []design.Node{{Type: design.NodeHeading, Props: map[string]string{"text": "Two"}}}},
		}})
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "bake", Version: "1.0.0", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	f := bundles[0].Files
	tpl := string(f["bake/templates/page.html"])
	checkBlocks(t, "page", tpl)
	for _, want := range []string{
		`<!-- wp:columns {"className":"with-sidebar sidebar-left"} -->`,
		`<!-- wp:column {"width":"30%"} --><div class="wp-block-column" style="flex-basis:30%"><!-- wp:template-part {"area":"uncategorized","className":"sidebar","slug":"side","tagName":"aside"} /-->`,
	} {
		if !strings.Contains(tpl, want) {
			t.Errorf("page template lacks %q\n%s", want, tpl)
		}
	}
	part := string(f["bake/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	for _, want := range []string{
		`<div class="wp-block-group studiora-slideshow hide-arrows"><!-- wp:group {"className":"slides","layout":{"type":"default"}} -->`,
		`<div class="wp-block-group slide">`,
	} {
		if !strings.Contains(part, want) {
			t.Errorf("part lacks %q", want)
		}
	}
	side := string(f["bake/parts/side.html"])
	if !strings.Contains(side, `<!-- wp:template-part {"area":"uncategorized","className":"area area-side-widgets","slug":"area-side-widgets"} /-->`) {
		t.Errorf("the sidebar refers to its widget area:\n%s", side)
	}
	if !strings.Contains(string(f["bake/parts/area-side-widgets.html"]), "Default widget") {
		t.Error("a widget area's default content is its template part")
	}
	var tj struct {
		TemplateParts []map[string]string `json:"templateParts"`
		Styles        struct {
			CSS string `json:"css"`
		} `json:"styles"`
	}
	if err := json.Unmarshal(f["bake/theme.json"], &tj); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(tj.Styles.CSS, ":root .wp-block-template-part.area > * { margin-block: 0; }") {
		t.Errorf("areas need the canvas's flow spacing:\n%s", tj.Styles.CSS)
	}
	found := map[string]string{}
	for _, p := range tj.TemplateParts {
		found[p["name"]] = p["title"] + "/" + p["area"]
	}
	if found["side"] != "Side notes/uncategorized" || found["area-side-widgets"] != "Sidebar widgets/uncategorized" {
		t.Errorf("template parts = %v", found)
	}
	if !strings.Contains(tj.Styles.CSS, "scroll-snap-type: x mandatory") || !strings.Contains(tj.Styles.CSS, "sidebar-left { flex-direction: row-reverse; }") {
		t.Error("theme CSS lacks the slideshow or left-sidebar rules")
	}
	if string(f["bake/"+slideshow.Script]) != slideshow.JS {
		t.Error("the theme ships the slideshow script")
	}
	if fn := string(f["bake/functions.php"]); !strings.Contains(fn, "wp_enqueue_script( 'bake-slideshow', get_theme_file_uri( 'studiora-slideshow.js' )") || strings.Contains(fn, "studiora-assets.css") {
		t.Errorf("functions.php = %s", fn)
	}
}

func TestScrollToTop(t *testing.T) {
	d := loadStarter(t, "simple")
	compileTheme := func() map[string][]byte {
		bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "bake", Version: "1.0.0", Design: d})
		if err != nil {
			t.Fatal(err)
		}
		return bundles[0].Files
	}
	if _, ok := compileTheme()["bake/functions.php"]; ok {
		t.Error("a design without extras needs no functions.php")
	}
	d.Tokens.ScrollToTop = true
	f := compileTheme()
	php := string(f["bake/functions.php"])
	for _, want := range []string{"add_action( 'wp_footer'", `echo '<a class="to-top" href="#" aria-label="Back to top">`} {
		if !strings.Contains(php, want) {
			t.Errorf("functions.php lacks %q:\n%s", want, php)
		}
	}
	if strings.Contains(php, "wp_enqueue_scripts") {
		t.Error("the button loads no stylesheet or script")
	}
	var tj struct {
		Styles struct {
			CSS string `json:"css"`
		} `json:"styles"`
	}
	if err := json.Unmarshal(f["bake/theme.json"], &tj); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(tj.Styles.CSS, ":root .to-top { position: fixed;") ||
		!strings.Contains(tj.Styles.CSS, "background: var(--wp--preset--color--"+d.Tokens.Base.Text+")") {
		t.Errorf("theme.json styles.css lacks the button:\n%s", tj.Styles.CSS)
	}
}

func TestScrollToTopStyleIsIncludedInWordPressTheme(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.ScrollToTop = true
	d.Tokens.ScrollToTopStyle = "outline"
	upgraded := d.ForWrite()
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "bake", Version: "1.0.0", Design: &upgraded})
	if err != nil {
		t.Fatal(err)
	}
	f := bundles[0].Files
	var theme struct {
		Styles struct {
			CSS string `json:"css"`
		} `json:"styles"`
	}
	if err := json.Unmarshal(f["bake/theme.json"], &theme); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(theme.Styles.CSS, ":root .to-top { box-sizing: border-box; border: 2px solid var(--wp--preset--color--"+d.Tokens.Base.Text+")") ||
		!strings.Contains(string(f["bake/functions.php"]), `class="to-top" href="#" aria-label="Back to top"`) {
		t.Fatal("outline style or scriptless accessible link absent from WordPress theme")
	}
}
