package stylecss

import (
	"fmt"
	"slices"
	"strings"

	"studiora/internal/domain/design"
)

const markerPrefix = "studiora-marker-"

// ListMarkerClass decorates UL only: an OL retains its native numbering
// and start even when it stores a marker preference for later.
func ListMarkerClass(n design.Node) string {
	marker := n.Prop("marker")
	if n.Type != design.NodeList || n.Prop("ordered") == "true" || !slices.Contains(design.ListMarkers, marker) {
		return ""
	}
	return markerPrefix + marker
}

// ListMarkerCSS changes only marker appearance. Fixed strings require no
// custom markup, external icon font, asset, script, or user-provided CSS.
func ListMarkerCSS() string {
	var b strings.Builder
	glyphs := map[string]string{"arrow": "→", "check": "✓", "star": "★", "diamond": "◆"}
	for _, marker := range design.ListMarkers {
		value := marker
		if glyph := glyphs[marker]; glyph != "" {
			value = fmt.Sprintf("%q", glyph+"  ")
		}
		fmt.Fprintf(&b, "ul.%s%s > li { list-style-type: %s; }\n", markerPrefix, marker, value)
	}
	b.WriteString("ul.studiora-marker-arrow:dir(rtl) > li { list-style-type: \"←  \"; }\n")
	return b.String()
}
