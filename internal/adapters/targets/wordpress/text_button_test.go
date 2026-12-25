package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestTextButtonMenuSpacingAndWordStyles(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Schema = design.AuthoringControlsSchemaVersion
	d.Tokens.RegionGap = "0px"
	d.Tokens.Fonts = append(d.Tokens.Fonts, design.Font{Slug: "serif2", Name: "Serif", Stack: "Georgia, serif"})
	d.Tokens.Elements = map[string]map[string]string{"link": {"color": d.Tokens.Base.Text}, "button-text": {"color": d.Tokens.Base.Text}}
	d.Parts[0].Nodes = []design.Node{
		{Type: design.NodeButton, Props: map[string]string{"text": "See the plan", "url": "#", "style": "text"}},
		{Type: design.NodeMenu, Props: map[string]string{"menu": d.Menus[0].ID, "overlay": "tablet", "itemGap": "2.5rem"}},
		{Type: design.NodeHeading, Props: map[string]string{"text": "Slow evenings", "rich": `Slow <span data-font="serif2" data-weight="400">evenings</span>`}},
	}
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Name: "Bakery", Slug: "my-site", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	part := string(bundles[0].Files["my-site/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	for _, want := range []string{
		`<div class="wp-block-button is-style-text">`, `"className":"studiora-menu-tablet"`, `"blockGap":"2.5rem"`, `"overlayMenu":"mobile"`,
		// WordPress splits a slug where letters meet digits.
		`<span class="has-serif-2-font-family" style="font-weight:400">evenings</span>`,
	} {
		if !strings.Contains(part, want) {
			t.Errorf("missing %s in\n%s", want, part)
		}
	}
	css := customCSS(d)
	for _, want := range []string{".is-style-text .wp-block-button__link { padding: 0;", "(600px <= width < 1024px)", ".wp-site-blocks > footer { margin-block-start: 0px; }"} {
		if !strings.Contains(css, want) {
			t.Errorf("CSS lacks %s", want)
		}
	}
	if strings.Contains(css, ".is-style-text > .wp-block-button__link:not(.has-text-color) {") {
		t.Error("the link colour replaced the text buttons' own colour")
	}
}
