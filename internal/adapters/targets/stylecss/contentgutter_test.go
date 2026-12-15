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
