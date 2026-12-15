package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestReadableGutterKeepsAuthoredPaddingOnItsSideAndDevice(t *testing.T) {
	var b strings.Builder
	AuthoredGutterRules(&b, ".chosen", design.Node{Type: design.NodeGroup, Props: map[string]string{
		"paddingY": "2rem", "paddingLeft": "0", "paddingRight@mobile": "3px", "paddingX@tablet": "6px", "padding@desktop": "8px",
	}})
	want := ".chosen { --studiora-gutter-left: 0px; }\n" +
		"@media (width < 600px) { .chosen { --studiora-gutter-right: 0px; } }\n" +
		"@media (600px <= width < 1024px) { .chosen { --studiora-gutter-left: 0px; --studiora-gutter-right: 0px; } }\n"
	if b.String() != want {
		t.Fatalf("got %s, want %s", b.String(), want)
	}
}

func TestReadableGutterNormalizesTheBoxModelOnlyForGutterRecipients(t *testing.T) {
	css := ContentGutterCSS(".reading-boundary", "p, .reading-group:not(.wide, .full)")
	want := ":where(.reading-boundary) > :where(p, .reading-group:not(.wide, .full)) {\n" +
		"    box-sizing: border-box;\n" +
		"    padding-left: var(--studiora-gutter-left);\n" +
		"    padding-right: var(--studiora-gutter-right);"
	if !strings.Contains(css, want) || strings.Count(css, "box-sizing:") != 1 {
		t.Fatalf("gutter recipients should share the canvas box model, not change full-bleed or other blocks:\n%s", css)
	}
}
