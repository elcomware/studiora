package targetcoverage

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestAdaptiveGridKeepsSourceOrderThroughSupportedTargets(t *testing.T) {
	for _, target := range registeredTargets(t) {
		id := target.Info().ID
		t.Run(id, func(t *testing.T) {
			src := source(t)
			src.Design.Pages[0].Nodes = []design.Node{{Type: design.NodeGroup,
				Props: map[string]string{"layout": "adaptive-grid", "gridMinCardWidth": "200", "gap": "24px", "anchor": "card-grid"},
				Children: []design.Node{
					{Type: design.NodeParagraph, Props: map[string]string{"text": "Adaptive authored first"}},
					{Type: design.NodeButton, Props: map[string]string{"text": "Adaptive authored last", "url": "https://example.com/adaptive"}},
				},
			}}
			d := src.Design.ForWrite()
			src.Design = &d
			got := compile(t, target, src)
			if id == "drupal" {
				for name, bytes := range got.files {
					if strings.Contains(string(bytes), "Adaptive authored first") {
						t.Errorf("theme-only output contains authored card: %s", name)
					}
				}
				for _, issue := range target.Compatibility(src) {
					if issue.Path == "page:home/0" && issue.Code == "adaptive-grid-theme-only" && issue.Disposition == "omitted" {
						return
					}
				}
				t.Fatal("missing adaptive grid omission")
			}
			out := compiledPage(t, target, got, src.Slug)
			first, last := strings.Index(out, "Adaptive authored first"), strings.Index(out, "Adaptive authored last")
			if first < 0 || last <= first || !strings.Contains(out, "https://example.com/adaptive") {
				t.Fatal("target lost authored source order or link")
			}
			if isWordPressGridTarget(id) {
				for _, text := range []string{`<!-- wp:group`, `"autoFit":true`, `"minimumColumnWidth":"200px"`, `"type":"grid"`, `<!-- wp:paragraph`, `<!-- wp:button`} {
					if !strings.Contains(out, text) {
						t.Errorf("missing native block field %s", text)
					}
				}
				if !strings.Contains(out, `"className":"studiora-adaptive-grid`) || !strings.Contains(out, ` studiora-adaptive-grid"`) {
					t.Error("native Grid needs a matching class in both editable attributes and its saved wrapper")
				}
				wrap := false
				for name, b := range got.files {
					if strings.HasSuffix(name, "/theme.json") && strings.Contains(string(b), ".studiora-adaptive-grid:where(.is-layout-grid)") &&
						strings.Contains(string(b), "overflow-wrap: anywhere") {
						wrap = true
					}
				}
				if !wrap {
					t.Error("native adaptive cards need scoped wrapping for long unbroken copy")
				}
				return
			}
			if id != "html" {
				t.Fatalf("unreviewed target %q", id)
			}
			if !strings.Contains(out, "is-adaptive-grid") || !strings.Contains(out, "--studiora-card-min:200px") {
				t.Fatal("missing typed static card grid")
			}
			for name, bytes := range got.files {
				if strings.HasSuffix(name, ".css") && strings.Contains(string(bytes), "repeat(auto-fit, minmax(min(100%, var(--studiora-card-min)), 1fr))") {
					if strings.Contains(string(bytes), "display: block;\n  --gap: 24px") {
						t.Fatal("generic layout overwrote adaptive grid display")
					}
					return
				}
			}
			t.Fatal("missing actual static adaptive-grid CSS")
		})
	}
}
