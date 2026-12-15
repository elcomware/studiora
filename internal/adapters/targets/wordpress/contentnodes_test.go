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
