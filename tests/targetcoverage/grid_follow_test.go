package targetcoverage

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestNestedGridFollowCompatibilityMatchesOutput(t *testing.T) {
	cell := func(p map[string]string, children ...design.Node) design.Node {
		if p == nil {
			p = map[string]string{}
		}
		p["gridCell"] = "true"
		return design.Node{Type: design.NodeGroup, Props: p, Children: children}
	}
	text := func(s string) design.Node {
		return design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": s}}
	}
	child := design.Node{Type: design.NodeGroup, Props: map[string]string{"layout": "grid", "gridColumns": "2", "gridRows": "1", "gridFollowParentColumns": "true"},
		Children: []design.Node{cell(nil, text("Nested title proof")), cell(nil, text("Nested price proof"))}}
	outer := design.Node{Type: design.NodeGroup, Props: map[string]string{"layout": "grid", "gridColumns": "2", "gridRows": "1"},
		Children: []design.Node{cell(map[string]string{"gridColumnSpan": "2"}, child), cell(nil)}}
	for _, target := range registeredTargets(t) {
		id := target.Info().ID
		t.Run(id, func(t *testing.T) {
			src := source(t)
			src.Design.Pages[0].Nodes = []design.Node{outer}
			d := src.Design.ForWrite()
			src.Design = &d
			if id != "html" {
				matched := false
				for _, i := range target.Compatibility(src) {
					if i.Path == "page:home/0/0/0" && ((isWordPressGridTarget(id) && i.Code == "grid-follow-stack-only" && i.Disposition == "fallback") ||
						(id == "drupal" && i.Code == "grid-follow-theme-only" && i.Disposition == "omitted")) {
						matched = true
					}
				}
				if !matched {
					t.Error("missing nested follow compatibility explanation at its authoring path")
				}
			}
			got := compile(t, target, src)
			if id == "drupal" {
				for k, v := range got.files {
					if strings.Contains(string(v), "Nested title proof") {
						t.Errorf("theme-only archive contains page content: %s", k)
					}
				}
				return
			}
			out := compiledPage(t, target, got, src.Slug)
			first, last := strings.Index(out, "Nested title proof"), strings.Index(out, "Nested price proof")
			if first < 0 || last <= first {
				t.Fatal("nested heading and price did not remain in source order")
			}
			if id == "html" && !strings.Contains(out, "data-grid-column-bridge") {
				t.Error("actual HTML did not enable the desktop bridge")
			}
			if isWordPressGridTarget(id) && (!strings.Contains(out, `"orientation":"vertical"`) || strings.Contains(out, "data-grid-column-bridge")) {
				t.Error("WordPress/Woo fallback does not preserve native stack markup")
			}
		})
	}
}
