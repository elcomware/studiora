package wordpress

import (
	"encoding/json"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestContentNodesCompileToCoreBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	cell := func(text string) design.Node {
		return design.Node{Type: design.NodeTableCell, Props: map[string]string{"text": text}}
	}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes,
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Fresh bread", "rich": "Fresh <strong>bread</strong>"}},
		design.Node{Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "3"}, Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{"text": "Mix", "rich": "<em>Mix</em>"}},
		}},
		design.Node{Type: design.NodeQuote, Props: map[string]string{"text": "Best", "cite": "Ann", "align": "center"}},
		design.Node{Type: design.NodeSeparator, Props: map[string]string{"style": "wide"}},
		design.Node{Type: design.NodeVideo, Props: map[string]string{"src": "https://example.com/v.mp4", "autoplay": "true"}},
		design.Node{Type: design.NodeVideo, Props: map[string]string{"src": "assets/oven.mp4", "poster": "assets/oven.jpg"}},
		design.Node{Type: design.NodeIcon, Props: map[string]string{"name": "leaf", "label": "Organic"}},
		design.Node{Type: design.NodeTable, Props: map[string]string{"caption": "Prices", "header": "true"}, Children: []design.Node{
			{Type: design.NodeTableRow, Children: []design.Node{cell("Loaf")}},
			{Type: design.NodeTableRow, Children: []design.Node{{Type: design.NodeTableCell, Props: map[string]string{"text": "Rye", "align": "right"}}}},
		}},
	)
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "bake", Design: d, Assets: map[string][]byte{"oven.mp4": {1}, "oven.jpg": {2}}})
	if err != nil {
		t.Fatal(err)
	}
	f := bundles[0].Files
	part := string(f["bake/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	for _, want := range []string{
		`<p>Fresh <strong>bread</strong></p>`,
		`<!-- wp:list {"ordered":true,"start":3} --><ol start="3" class="wp-block-list"><!-- wp:list-item --><li><em>Mix</em></li><!-- /wp:list-item --></ol>`,
		`<blockquote class="wp-block-quote has-text-align-center"><!-- wp:paragraph --><p>Best</p><!-- /wp:paragraph --><cite>Ann</cite></blockquote>`,
		`<hr class="wp-block-separator has-alpha-channel-opacity is-style-wide"/>`,
		`<video autoplay controls muted src="https://example.com/v.mp4" playsinline></video>`,
		`<!-- wp:html --><span class="studiora-icon"><svg`,
		`<thead><tr><th>Loaf</th></tr></thead><tbody><tr><td class="has-text-align-right" data-align="right">Rye</td></tr></tbody></table><figcaption class="wp-element-caption">Prices</figcaption>`,
	} {
		if !strings.Contains(part, want) {
			t.Errorf("part lacks %q", want)
		}
	}
	var pattern string
	for name, data := range f {
		if strings.HasPrefix(name, "bake/patterns/") && strings.Contains(string(data), "wp:video") {
			pattern = string(data)
		}
	}
	if !strings.Contains(pattern, `poster="<?php echo esc_url( get_theme_file_uri( 'assets/oven.jpg' ) ); ?>" src="<?php echo esc_url( get_theme_file_uri( 'assets/oven.mp4' ) ); ?>"`) {
		t.Errorf("an asset video needs both files from the theme:\n%s", pattern)
	}
	if !strings.Contains(string(f["bake/theme.json"]), "studiora-icon") {
		t.Error("icons need their base style")
	}
}

func TestStyledTableCellsAreReported(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeTable, Children: []design.Node{
		{Type: design.NodeTableRow, Children: []design.Node{{Type: design.NodeTableCell, Props: map[string]string{"text": "x", "background": d.Tokens.Colors[0].Slug}}}},
	}})
	var found bool
	for _, is := range (Target{}).Compatibility(ports.Source{Kind: project.KindTheme, Design: d}) {
		found = found || strings.Contains(is.Message, "table rows and cells")
	}
	if !found {
		t.Error("a styled table cell must be reported, not dropped silently")
	}
}

func TestCustomListMarkerIsAPortableCoreBlockClass(t *testing.T) {
	d := loadStarter(t, "simple")
	for _, ordered := range []bool{false, true} {
		props := map[string]string{"marker": "check"}
		if ordered {
			props["ordered"], props["start"] = "true", "7"
		}
		d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeList, Props: props, Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{"text": "One"}},
		}})
	}
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "bake", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	f := bundles[0].Files
	part := string(f["bake/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "list", part)
	for _, want := range []string{
		`<!-- wp:list {"className":"studiora-marker-check"} --><ul class="wp-block-list studiora-marker-check">`,
		`<!-- wp:list {"ordered":true,"start":7} --><ol start="7" class="wp-block-list">`,
	} {
		if !strings.Contains(part, want) {
			t.Errorf("marked list lacks %q", want)
		}
	}
	var theme struct {
		Styles struct{ CSS string }
	}
	if err := json.Unmarshal(f["bake/theme.json"], &theme); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(theme.Styles.CSS, `ul.studiora-marker-check > li { list-style-type: "✓  "; }`) {
		t.Error("theme.json lacks the core block marker's CSS")
	}
}

func TestWaveDividerExportsNativeBlock(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeSeparator, Props: map[string]string{"style": "wave", "boxHeight": "36px"}})
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "bake", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	files := bundles[0].Files
	part := string(files["bake/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "wave divider", part)
	for _, want := range []string{`<!-- wp:separator {"className":"is-style-wave st-`, `<hr class="wp-block-separator has-alpha-channel-opacity is-style-wave st-`} {
		if !strings.Contains(part, want) {
			t.Errorf("part lacks %q", want)
		}
	}
	theme := string(files["bake/theme.json"])
	for _, want := range []string{":root .wp-block-separator:where(.is-style-wave)", "clip-path: polygon(", "height: 36px"} {
		if !strings.Contains(theme, want) {
			t.Errorf("theme lacks %q", want)
		}
	}
}

func TestOptInTableRowHeadersStayInNativeTableBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	row := func(labels ...string) design.Node {
		node := design.Node{Type: design.NodeTableRow}
		for _, label := range labels {
			node.Children = append(node.Children, design.Node{Type: design.NodeTableCell, Props: map[string]string{"text": label}})
		}
		return node
	}
	rows := []design.Node{row("Feature", "Standard"), row("Registration", "Included")}
	d.Templates[0].Nodes = append(d.Templates[0].Nodes,
		design.Node{Type: design.NodeTable, Props: map[string]string{"caption": "Ordinary", "header": "true"}, Children: rows},
		design.Node{Type: design.NodeTable, Props: map[string]string{"caption": "Compare plans", "header": "true", "rowHeaders": "true"}, Children: rows},
	)
	if err := d.Validate(); err != nil {
		t.Fatalf("valid comparison table: %v", err)
	}
	b := compileStarterTheme(t, d)
	html := string(b.Files[b.Root+"/templates/"+d.Templates[0].ID+".html"])
	checkBlocks(t, "tables with and without row headers", html)
	for _, want := range []string{
		`<tbody><tr><td>Registration</td><td>Included</td></tr></tbody></table><figcaption class="wp-element-caption">Ordinary`,
		`<tbody><tr><th scope="row">Registration</th><td>Included</td></tr></tbody></table><figcaption class="wp-element-caption">Compare plans`,
	} {
		if !strings.Contains(html, want) {
			t.Errorf("native core/table output missing %q", want)
		}
	}
	if strings.Count(html, "<!-- wp:table ") != 2 || strings.Count(html, `scope="row"`) != 1 {
		t.Error("both tables must be core/table and only one must expose row headers")
	}
}

func TestSectionPricingUsesEditableCoreTableWithTwoPeriods(t *testing.T) {
	d := loadStarter(t, "simple")
	raw := `{"caption":"Compare plans","featureLabel":"Feature","billingLabel":"Billing period","monthlyLabel":"Monthly","yearlyLabel":"Yearly","featuredLabel":"Recommended","yesLabel":"Included","noLabel":"Not included","unsetLabel":"Not specified","featuredPlan":"plus","plans":[{"id":"start","name":"Start","monthly":"10 €","yearly":"100 €"},{"id":"plus","name":"Plus","includes":["support"]}],"features":[{"id":"support","name":"Support & advice"}]}`
	d.Templates[0].Nodes = append(d.Templates[0].Nodes, design.Node{Type: design.NodeGroup,
		Props: map[string]string{"tag": "section", "sectionCategory": "pricing", "sectionFrame": "stack", "pricingData": raw}})
	b := compileStarterTheme(t, d)
	html := string(b.Files[b.Root+"/templates/"+d.Templates[0].ID+".html"])
	checkBlocks(t, "editable pricing", html)
	for _, want := range []string{`<!-- wp:table {"className":"studiora-billing-`, `"hasFixedLayout":false}`, `Plus (Recommended)`, `<th scope="row">Monthly</th><td>10 €</td><td>Not specified</td>`, `<th scope="row">Yearly</th><td>100 €</td><td>Not specified</td>`, `<th scope="row">Support &amp; advice</th><td>Not included</td><td>Included</td>`} {
		if !strings.Contains(html, want) {
			t.Errorf("native pricing missing %q", want)
		}
	}
	if strings.Contains(html, `type="radio"`) {
		t.Error("native core Table fallback must not claim to have a billing switch")
	}
	for _, issue := range (Target{}).Compatibility(ports.Source{Kind: project.KindTheme, Design: d}) {
		if issue.Disposition == "fallback" && !issue.Blocking && strings.Contains(issue.Message, "Monthly and yearly") {
			return
		}
	}
	t.Error("adapter did not report the native table billing fallback")
}

func TestColumnSeparatorsKeepNativeEditableColumns(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeColumns, Props: map[string]string{
		"containerWidth": "wide", "columnSeparators": "true",
	}, Children: []design.Node{
		{Type: design.NodeColumn, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Left copy"}}}},
		{Type: design.NodeColumn, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Right copy"}}}},
	}})
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "bake", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	f := bundles[0].Files
	part := string(f["bake/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	for _, want := range []string{
		`<!-- wp:columns {"align":"wide","className":"studiora-column-separators"} -->`,
		`class="wp-block-columns alignwide studiora-column-separators"`, `<p>Left copy</p>`, `<p>Right copy</p>`,
	} {
		if !strings.Contains(part, want) {
			t.Errorf("native columns missing %q", want)
		}
	}
	if strings.Count(part, "<!-- wp:column -->") != 2 || strings.Contains(part, "<!-- wp:separator") {
		t.Fatal("decorative row option changed the editable child blocks")
	}
}

func TestMobileKeepUsesNativeColumnSetting(t *testing.T) {
	d := loadStarter(t, "simple")
	columns := []design.Node{
		{Type: design.NodeColumn, Props: map[string]string{"width": "35%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "First authored column"}}}},
		{Type: design.NodeColumn, Props: map[string]string{"width": "65%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Second authored column"}}}},
	}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes,
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "keep-row", "mobileColumns": "keep", "columnSeparators": "true"}, Children: columns},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "default-row"}, Children: columns},
	)
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "bake", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	part := string(bundles[0].Files["bake/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	for _, expected := range []string{
		`"className":"studiora-column-separators","isStackedOnMobile":false`,
		`class="wp-block-columns is-not-stacked-on-mobile studiora-column-separators" id="keep-row"`,
		`class="wp-block-columns" id="default-row"`,
		`style="flex-basis:35%"`, `style="flex-basis:65%"`,
	} {
		if !strings.Contains(part, expected) {
			t.Errorf("missing native row markup %q", expected)
		}
	}
	if strings.Count(part, "is-not-stacked-on-mobile") != 1 || strings.Count(part, `"isStackedOnMobile":false`) != 1 {
		t.Fatal("the setting must only change the explicitly opted-in row")
	}
}

func TestMobilePairsPreserveNativeColumnsAndStackFallback(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeColumns, Props: map[string]string{"mobileColumns": "pairs", "columnSeparators": "true", "containerWidth": "content"}, Children: []design.Node{
		{Type: design.NodeColumn, Props: map[string]string{"width": "40%"}},
		{Type: design.NodeColumn, Props: map[string]string{"width": "35%"}},
		{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}},
	}})
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "bake", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	f := bundles[0].Files
	part := string(f["bake/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	class := "studiora-width-content studiora-columns-pairs studiora-column-separators"
	if !strings.Contains(part, `<!-- wp:columns {"className":"`+class+`"} -->`) ||
		!strings.Contains(part, `class="wp-block-columns `+class+`"`) || strings.Contains(part, "is-not-stacked-on-mobile") {
		t.Fatalf("paired layout must keep genuinely editable core Columns and default stack without the theme: %s", part)
	}
	for _, width := range []string{"40%", "35%", "25%"} {
		if !strings.Contains(part, "flex-basis:"+width) {
			t.Errorf("native desktop width %s changed", width)
		}
	}
	theme := string(f["bake/theme.json"])
	if !strings.Contains(theme, ".wp-block-columns.studiora-columns-pairs:not(.is-not-stacked-on-mobile)") ||
		!strings.Contains(theme, "repeat(2, minmax(0, 1fr))") {
		t.Fatal("phone-only authored pair layout is missing, or ignores native Keep")
	}
}

func TestMobileScrollKeepsNativeMarkupAndOnlyLabelsPublicRows(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeColumns, Props: map[string]string{"mobileColumns": "scroll"}, Children: []design.Node{
		{Type: design.NodeColumn, Props: map[string]string{"width": "35%"}},
		{Type: design.NodeColumn, Props: map[string]string{"width": "65%"}},
	}})
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "bake", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	f := bundles[0].Files
	part := string(f["bake/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	if !strings.Contains(part, `<!-- wp:columns {"className":"studiora-columns-scroll"} -->`) ||
		!strings.Contains(part, `class="wp-block-columns studiora-columns-scroll"`) ||
		strings.Contains(part, "tabindex=") || strings.Contains(part, "is-not-stacked-on-mobile") {
		t.Fatal("scroll must stay a valid native block with stack fallback")
	}
	php := string(f["bake/functions.php"])
	for _, value := range []string{"render_block_core/columns", "WP_HTML_Tag_Processor", "studiora-columns-scroll", "isStackedOnMobile", "tabindex", "aria-label"} {
		if !strings.Contains(php, value) {
			t.Errorf("public hook missing %q", value)
		}
	}
}

// WordPress differs from the canvas by default in these places.
func TestStylesheetMatchesCanvasDefaults(t *testing.T) {
	d := &design.Document{Pages: []design.Page{{Nodes: []design.Node{
		{Type: design.NodeDetails}, {Type: design.NodeMenu, Props: map[string]string{"activeStyle": "line"}},
	}}}}
	css := customCSS(d)
	for _, want := range []string{
		":root .wp-block-details > :where(summary + *) { margin-block-start: .75rem; }",
		":root .wp-block-navigation__responsive-container-open { padding: .25rem; }",
		`:has(> [aria-expanded="true"]):not(.is-menu-open *)`,
	} {
		if !strings.Contains(css, want) {
			t.Errorf("stylesheet lacks %q", want)
		}
	}
}
