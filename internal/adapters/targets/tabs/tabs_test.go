package tabs

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestTabsCarryTheirOptions(t *testing.T) {
	tab := func(open string) design.Node {
		return design.Node{Type: design.NodeTab, Props: map[string]string{"text": "A", "open": open}}
	}
	n := design.Node{Type: design.NodeTabs, Props: map[string]string{"tabsStyle": "box", "tabsPlacement": "side"}, Children: []design.Node{tab(""), tab("true"), tab("true")}}
	if got := Classes(n); got != "studiora-tabs is-tabs-box is-tabs-side" {
		t.Errorf("classes = %q", got)
	}
	if First(n) != 1 || First(design.Node{Children: []design.Node{tab(""), tab("")}}) != 0 {
		t.Error("the marked tab, or the first, opens first")
	}
	css := CSS("1rem", "ink", "paper")
	if strings.Contains(css, "$") || !strings.Contains(css, "color: paper") || !strings.Contains(css, "margin-block-start: 1rem") {
		t.Error("the target's names are missing from the CSS")
	}
	for _, class := range []string{groupClass, Panel, "studiora-tab-list", "studiora-tab-label"} {
		if !strings.Contains(css, "."+class) || !strings.Contains(JS, class) {
			t.Errorf("the script and the CSS disagree on %s", class)
		}
	}
}
