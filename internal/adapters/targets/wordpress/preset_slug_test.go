package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

// Expected values were produced by WordPress 7.2's own _wp_to_kebab_case.
func TestPresetSlugMatchesWordPress(t *testing.T) {
	for slug, want := range map[string]string{
		"ink": "ink", "brand-red": "brand-red", "sand-4c48": "sand-4-c-48", "tone-4c4842": "tone-4-c-4842",
		"h1": "h-1", "2xl": "2-xl", "100": "100", "21st": "21st", "11th": "11-th", "4th": "4th", "13th": "13-th",
		"1sta": "1-sta", "a21st": "a-21st", "3rd-x": "3rd-x", "20th5": "20-th-5", "112th": "112-th",
		"1st2nd": "1-st-2nd", "a--b": "a-b", "a-": "a",
	} {
		if got := presetSlug(slug); got != want {
			t.Errorf("presetSlug(%q) = %q, want %q", slug, got, want)
		}
	}
}

func TestMixedSlugPresetsReachGeneratedStyles(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Colors = append(d.Tokens.Colors,
		design.Color{Slug: "sand-4c48", Name: "Sand", Value: "#4c4842"},
		design.Color{Slug: "sea2", Name: "Sea", Value: "#0b6e99"})
	d.Tokens.FontSizes = append(d.Tokens.FontSizes, design.Size{Slug: "h1", Name: "Display", Value: "3rem"})
	d.Tokens.Base.Background = "sea2"
	d.Templates[0].Nodes = append(d.Templates[0].Nodes,
		design.Node{Type: design.NodeGroup, Props: map[string]string{"color": "sea2", "background": "sand-4c48"}, Children: []design.Node{
			{Type: design.NodeHeading, Props: map[string]string{"text": "Dunes", "color": "sand-4c48", "fontSize": "h1"}},
			{Type: design.NodeParagraph, Props: map[string]string{"text": "Low tide", "rich": `Low <span data-color="sand-4c48">tide</span>`}},
		}})
	upgraded := d.ForWrite()
	bundle := compileStarterTheme(t, &upgraded)
	markup := string(bundle.Files[bundle.Root+"/templates/"+d.Templates[0].ID+".html"])
	theme := string(bundle.Files[bundle.Root+"/theme.json"])
	checkBlocks(t, "mixed slugs", markup)
	for _, want := range []string{
		`"backgroundColor":"sand-4c48"`, `"textColor":"sea2"`,
		"has-sea-2-color has-sand-4-c-48-background-color", `<span class="has-inline-color has-sand-4-c-48-color">tide</span>`,
	} {
		if !strings.Contains(markup, want) {
			t.Errorf("missing %q in markup", want)
		}
	}
	for _, want := range []string{
		`"slug": "sand-4c48"`, "var(--wp--preset--color--sand-4-c-48)",
		"var(--wp--preset--color--sea-2)", "var(--wp--preset--font-size--h-1)",
	} {
		if !strings.Contains(theme, want) {
			t.Errorf("missing %q in theme.json", want)
		}
	}
	for _, name := range []string{"color--sand-4c48", "color--sea2", "font-size--h1", "has-sand-4c48", "has-sea2"} {
		for file, content := range bundle.Files {
			if strings.Contains(string(content), name) {
				t.Errorf("%s still refers to %q, which WordPress never defines", file, name)
			}
		}
	}
}

func TestCollidingPresetSlugsAreReported(t *testing.T) {
	issues := presetSlugIssues(design.Tokens{Colors: []design.Color{{Slug: "sea2"}, {Slug: "sand"}, {Slug: "sea-2"}},
		FontSizes: []design.Size{{Slug: "sea2"}}})
	if len(issues) != 1 || issues[0].Path != "tokens.colors/2" || issues[0].Code != "preset-slug-collision" {
		t.Fatalf("issues = %+v", issues)
	}
}
