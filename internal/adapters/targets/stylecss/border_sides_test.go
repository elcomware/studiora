package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestEveryEdgeCanComeBack(t *testing.T) {
	var b strings.Builder
	opts.Rules(&b, tokens, design.NodeButton, ".x", map[string]string{"borderSides": "bottom", "borderWidth": "2px", "borderSides@desktop": "all"})
	if got := b.String(); !strings.Contains(got, "border-width: 2px 2px 2px 2px; }") {
		t.Errorf("the desktop border misses edges: %s", got)
	}
}

func TestEachEdgeKeepsItsOwnWidth(t *testing.T) {
	var b strings.Builder
	opts.Rules(&b, tokens, design.NodeButton, ".x", map[string]string{"borderWidth": "1px 2px 0", "borderSides@desktop": "top bottom", "borderWidth@desktop": "1px 2px 3px"})
	if got := b.String(); !strings.Contains(got, ".x { border-width: 1px 2px 0; }") || !strings.Contains(got, "border-width: 1px 0 3px 0;") {
		t.Errorf("edges lost their own widths: %s", got)
	}
}

func TestBorderSidesKeepsTheOtherEdgesOffOnEveryScreen(t *testing.T) {
	var b strings.Builder
	opts.Rules(&b, tokens, design.NodeButton, ".x", map[string]string{
		"borderSides": "bottom", "borderWidth": "2px", "borderWidth@tablet": "4px", "borderSides@desktop": "top bottom", "borderSides@mobile": "left"})
	for _, want := range []string{
		".x { border-radius: 0; border-width: 0 0 2px 0; }",
		".x { border-radius: 0; border-width: 0 0 0 2px; }",
		".x { border-radius: 0; border-width: 0 0 4px 0; }",
		".x { border-radius: 0; border-width: 4px 0 4px 0; }",
	} {
		if !strings.Contains(b.String(), want) {
			t.Errorf("missing %q in\n%s", want, b.String())
		}
	}
	b.Reset()
	opts.Rules(&b, tokens, design.NodeButton, ".x", map[string]string{"borderSides": "top", "borderRadius": "8px"})
	if got := b.String(); !strings.Contains(got, "border-radius: 8px; border-width: 1px 0 0 0;") {
		t.Errorf("an authored radius or the default width is lost: %s", got)
	}
	b.Reset()
	opts.Rules(&b, tokens, design.NodeButton, ".x", map[string]string{"borderWidth": "2px"})
	if got := b.String(); got != ".x { border-width: 2px; }\n" {
		t.Errorf("a full border changed: %s", got)
	}
}
