package stylecss

import "studiora/internal/domain/design"

// RegionGapCSS sets the space between header, page and footer. regions is the
// target's selector for every region after the first; the strips and header
// overlays that already sit flush keep their more specific rules.
func RegionGapCSS(t design.Tokens, regions string) string {
	if t.RegionGap == "" {
		return ""
	}
	return regions + " { margin-block-start: " + t.RegionGap + "; }\n"
}
