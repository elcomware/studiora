package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestMovingBackgroundKeepsRoomForItsButton(t *testing.T) {
	rules := func(props map[string]string) string {
		var b strings.Builder
		Options{}.BackgroundRoomRules(&b, design.Tokens{}, ".hero", design.Node{Type: design.NodeGroup, Props: props})
		return b.String()
	}
	if got := rules(map[string]string{"backgroundImage": "assets/a.webp"}); got != "" {
		t.Errorf("a group without a choice changed: %s", got)
	}
	if got := rules(map[string]string{"backgroundMode": "video"}); !strings.Contains(got, "{ padding-bottom: "+backgroundButtonRoom+"; }") {
		t.Errorf("no room without padding: %s", got)
	}
	if got := rules(map[string]string{"backgroundMode": "video", "advancedCss": "padding-bottom: 1px"}); got != "" {
		t.Errorf("overrode the author's own CSS: %s", got)
	}
	got := rules(map[string]string{"backgroundMode": "video", "padding": "1rem 2rem 7rem", "padding@mobile": "2rem", "paddingBottom@desktop": "9rem"})
	for _, want := range []string{
		".hero:where(:has(> .studiora-background-media:not(.is-picture))) { padding-bottom: max(7rem, ",
		"@media (width < 600px) { .hero", "max(2rem, ", "@media (min-width: 1024px) { .hero", "max(9rem, ",
	} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in:\n%s", want, got)
		}
	}
	if strings.Contains(got, "(min-width: 600px)") {
		t.Errorf("a size without its own padding got a rule:\n%s", got)
	}
}
