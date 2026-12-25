package stylecss

import (
	"testing"

	"studiora/internal/domain/design"
)

func TestRegionGapCSS(t *testing.T) {
	if css := RegionGapCSS(design.Tokens{}, ".a"); css != "" {
		t.Errorf("a design without the setting got %q", css)
	}
	if css := RegionGapCSS(design.Tokens{RegionGap: "0px"}, ".a > * + *"); css != ".a > * + * { margin-block-start: 0px; }\n" {
		t.Errorf("got %q", css)
	}
}
