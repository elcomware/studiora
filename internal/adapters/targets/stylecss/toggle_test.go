package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestToggleTakesTheSiteButtonsLook(t *testing.T) {
	n := design.Node{Type: design.NodeDetails, Props: map[string]string{"toggleStyle": "outline", "toggleMark": "plus"}}
	if got := ToggleClass(n); got != "is-toggle-outline is-mark-plus" {
		t.Errorf("class %q", got)
	}
	n.Type = design.NodeGroup
	if StylesToggles(n) || StylesToggles(design.Node{Type: design.NodeDetails}) {
		t.Error("only an expandable section with its own look needs the styles")
	}
	name := func(s string) string { return "var(--" + s + ")" }
	o := Options{Vars: Vars{Color: name, Font: name, Size: name, Spacing: name}}
	var b strings.Builder
	o.ToggleDefaults(&b, design.Tokens{Elements: map[string]map[string]string{
		"button": {"borderRadius": "999px"}, "button-outline:hover": {"color": "accent"}, "link": {"color": "accent"}}})
	for _, want := range []string{".is-toggle-fill > summary { border-radius: 999px", ".is-toggle-outline > summary:hover { color: var(--accent)"} {
		if !strings.Contains(b.String(), want) {
			t.Errorf("%q lacks %q", b.String(), want)
		}
	}
	if strings.Count(b.String(), "summary") != 5 {
		t.Errorf("unexpected rules: %s", b.String())
	}
}
