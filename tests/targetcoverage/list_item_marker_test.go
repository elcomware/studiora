package targetcoverage

import (
	"strings"
	"studiora/internal/domain/design"
	"testing"
)

func TestItemMarkerCompilesAsAnEditableNativeOverrideOnlyWhereApplicable(t *testing.T) {
	item := func(label, marker string, nested ...design.Node) design.Node {
		return design.Node{Type: design.NodeListItem, Props: map[string]string{"text": label, "itemMarker": marker}, Children: nested}
	}
	nested := design.Node{Type: design.NodeList, Props: map[string]string{"marker": "disc"}, Children: []design.Node{item("Ordinary nested detail", "")}}
	for _, target := range registeredTargets(t) {
		id := target.Info().ID
		t.Run(id, func(t *testing.T) {
			src := source(t)
			src.Design.Pages[0].Nodes = []design.Node{
				{Type: design.NodeList, Props: map[string]string{"marker": "chevron", "markerAlign": "optical"}, Children: []design.Node{item("Included standard", ""), item("Not included express", "cross", nested), item("Included other", "")}},
				{Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "9", "reversed": "true"}, Children: []design.Node{item("Nine", "check")}},
				{Type: design.NodeList, Props: map[string]string{"listInlineSeparator": "dot"}, Children: []design.Node{item("Inline one", "star"), item("Inline two", "")}},
			}
			d := src.Design.ForWrite()
			src.Design = &d
			got := compile(t, target, src)
			if id == "drupal" {
				found := false
				for _, i := range target.Compatibility(src) {
					found = found || i.Code == "list-item-marker-theme-only"
				}
				if !found {
					t.Error("missing actual omitted authored marker report")
				}
				return
			}
			page := compiledPage(t, target, got, src.Slug)
			if strings.Count(page, "studiora-item-marker-cross") < 1 || strings.Contains(page, "studiora-item-marker-check") || strings.Contains(page, "studiora-item-marker-star") {
				t.Error("missing one cross or leaked dormant ordered/inline markers")
			}
			if isWordPressGridTarget(id) && !strings.Contains(page, `"className":"studiora-item-marked studiora-item-marker-cross"`) {
				t.Error("override must remain an editable core/list-item class")
			}
			if !strings.Contains(page, `start="9"`) || !strings.Contains(page, "Ordinary nested detail") || !strings.Contains(page, "reversed") {
				t.Error("native reading structures changed")
			}
		})
	}
}
