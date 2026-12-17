package targetcoverage

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestInlineListPreservesNativeMarkupAndFallback(t *testing.T) {
	for _, target := range registeredTargets(t) {
		id := target.Info().ID
		t.Run(id, func(t *testing.T) {
			src := source(t)
			item := func(words string) design.Node {
				return design.Node{Type: design.NodeListItem, Props: map[string]string{"text": words}}
			}
			active := design.Node{Type: design.NodeList, Props: map[string]string{
				"anchor": "inline-links", "listInlineSeparator": "slash", "listColumns": "3", "marker": "chevron", "markerAlign": "optical",
			}, Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{
				"text": "First inline link", "rich": `<a href="#inline-links">First inline link</a>`,
			}}, item("Second inline link")}}
			ordered := design.Node{Type: design.NodeList, Props: map[string]string{
				"anchor": "original-numbering", "listInlineSeparator": "dot", "listColumns": "3", "ordered": "true", "start": "12",
			}, Children: []design.Node{item("First number"), item("Second number")}}
			nested := design.Node{Type: design.NodeList, Props: map[string]string{
				"anchor": "original-nesting", "listInlineSeparator": "bar", "marker": "chevron",
			}, Children: []design.Node{item("Original outer copy")}}
			nested.Children[0].Children = []design.Node{{Type: design.NodeList, Children: []design.Node{item("Original nested copy")}}}
			src.Design.Pages[0].Nodes = append(src.Design.Pages[0].Nodes, active, ordered, nested)
			if id == "drupal" {
				for _, issue := range target.Compatibility(src) {
					if issue.Code == "list-inline-theme-only" && issue.Disposition == "omitted" {
						return
					}
				}
				t.Fatal("Drupal omitted the styled inline list without saying so")
			}
			out := compile(t, target, src)
			page := compiledPage(t, target, out, src.Slug)
			for _, keep := range []string{"First inline link", "Second inline link", `href="#inline-links"`, "studiora-list-inline-slash",
				"studiora-list-columns-3", `start="12"`, "studiora-marker-chevron", "Original nested copy"} {
				if !strings.Contains(page, keep) {
					t.Errorf("missing native output %q", keep)
				}
			}
			for _, line := range strings.Split(page, "\n") {
				if strings.Contains(line, "studiora-list-inline-slash") &&
					(strings.Contains(line, "studiora-list-columns-3") || strings.Contains(line, "studiora-marker-optical")) {
					t.Errorf("inline styling competes with an old decoration: %s", line)
				}
			}
			if strings.Contains(page, "studiora-list-inline-dot") || strings.Contains(page, "studiora-list-inline-bar") {
				t.Error("ordered and nested preferences must not change current native rendering")
			}
			if isBlockTheme(out, src.Slug) && (!strings.Contains(page, `"className":"studiora-list-inline studiora-list-inline-slash"`) ||
				!strings.Contains(page, `class="wp-block-list studiora-list-inline studiora-list-inline-slash"`)) {
				t.Error("native block attributes and authored markup disagree")
			}
			for _, want := range []string{"overflow:clip", "flex-wrap:wrap", "inset-inline-start:-.75rem", "forced-colors:active", "content:\"\"", "CanvasText"} {
				if !strings.Contains(out.css, want) {
					t.Errorf("CSS missing %q", want)
				}
			}
		})
	}
}
