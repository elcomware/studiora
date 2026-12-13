package wordpress

import (
	"encoding/json"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestStylesCompileToThemeCSS(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Spacing = []design.Size{{Slug: "md", Name: "Medium", Value: "1.5rem"}}
	d.Tokens.Elements = map[string]map[string]string{"h2": {"fontSize@desktop": "3rem"}}
	c := d.Tokens.Colors[1].Slug
	head := design.Node{Type: design.NodeHeading, Props: map[string]string{"text": "Hi", "align": "center", "padding": "md", "background": c, "hidden@tablet": "true"}}
	btn := design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Go", "url": "https://example.com", "style": "outline", "borderRadius": "0"}}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, head, btn)
	b := compileStarterTheme(t, d)

	var tj struct {
		Settings struct {
			Spacing struct {
				SpacingSizes []map[string]string `json:"spacingSizes"`
			} `json:"spacing"`
		} `json:"settings"`
		Styles struct {
			CSS string `json:"css"`
		} `json:"styles"`
	}
	if err := json.Unmarshal(b.Files["my-site/theme.json"], &tj); err != nil {
		t.Fatal(err)
	}
	if s := tj.Settings.Spacing.SpacingSizes; len(s) != 1 || s[0]["slug"] != "md" || s[0]["size"] != "1.5rem" {
		t.Errorf("spacingSizes = %v", s)
	}
	hc, bc := stylecss.Class(head), stylecss.Class(btn)
	for _, want := range []string{
		":root ." + hc + " { background-color: var(--wp--preset--color--" + c + "); padding: var(--wp--preset--spacing--md); }",
		"@media (min-width: 600px) and (max-width: 1023.98px) {\n  :root ." + hc + " { display: none !important; }",
		":root ." + bc + " .wp-block-button__link { border-radius: 0; }",
		"@media (min-width: 1024px) {\n  :root h2 { font-size: 3rem; }\n}",
	} {
		if !strings.Contains(tj.Styles.CSS, want) {
			t.Errorf("styles.css lacks %q\n%s", want, tj.Styles.CSS)
		}
	}
	part := string(b.Files["my-site/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	for _, want := range []string{
		`"className":"` + hc + `"`, `<h2 class="wp-block-heading has-text-align-center ` + hc + `">Hi</h2>`,
		`"className":"is-style-outline ` + bc + `"`, `<div class="wp-block-button is-style-outline ` + bc + `">`,
	} {
		if !strings.Contains(part, want) {
			t.Errorf("part lacks %q\n%s", want, part)
		}
	}
}

func TestAssetBackgroundsAreReportedOnlyWhenUnshippable(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Body = map[string]string{"backgroundImage": "assets/paper.png"}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeGroup,
		Props: map[string]string{"backgroundImage@desktop": "assets/Hero Shot.jpg"}})
	issues := Target{}.Compatibility(ports.Source{Kind: "theme", Design: d})
	var found []string
	for _, is := range issues {
		if strings.Contains(is.Message, "backgroundImage") {
			found = append(found, is.Path)
		}
	}
	if len(found) != 1 || !strings.HasPrefix(found[0], "part:") {
		t.Errorf("asset background issues at %v", found)
	}
	b := compileStarterTheme(t, d)
	if strings.Contains(string(b.Files["my-site/theme.json"]), "assets/") {
		t.Error("theme.json custom CSS is inline in the page and must not point at theme files")
	}
}
