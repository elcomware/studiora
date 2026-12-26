package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestLargestSizeHoldsOnWiderScreens(t *testing.T) {
	css := func(props map[string]string) string {
		var b strings.Builder
		Options{}.Rules(&b, design.Tokens{}, design.NodeHeading, ".title", props)
		return b.String()
	}
	got := css(map[string]string{"fontSize": "3rem", "maxFontSize": "6rem", "fontSize@desktop": "7vw"})
	for _, want := range []string{".title { font-size: min(3rem, 6rem); }", "font-size: min(7vw, 6rem)"} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %s in\n%s", want, got)
		}
	}
	if got := css(map[string]string{"fontSize": "7vw", "maxFontSize@desktop": "5rem"}); !strings.Contains(got, ".title { font-size: 7vw; }") || !strings.Contains(got, "min(7vw, 5rem)") {
		t.Errorf("a limit for one screen size needs the size it limits:\n%s", got)
	}
	if got := css(map[string]string{"maxFontSize": "5rem"}); got != "" {
		t.Errorf("a limit alone sets no size: %s", got)
	}
}
