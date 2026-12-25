package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestMirroredIconRuleMatchesTheIconMarkup(t *testing.T) {
	if !strings.Contains(MirroredIconCSS, ":dir(rtl) > svg.studiora-directional") ||
		!strings.Contains(design.IconSVG("arrow-right", ""), `class="studiora-directional"`) {
		t.Fatal("the rule and the icon must share a class")
	}
}
