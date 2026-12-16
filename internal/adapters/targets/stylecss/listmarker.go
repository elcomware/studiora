package stylecss

import (
	"fmt"
	"maps"
	"regexp"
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
	glyphs := map[string]string{"arrow": "→", "check": "✓", "star": "★", "diamond": "◆", "dash": "–", "chevron": "›", "cross": "×"}
	for _, marker := range design.ListMarkers {
		value := marker
		if glyph := glyphs[marker]; glyph != "" {
			value = fmt.Sprintf("%q", glyph+"  ")
		}
		fmt.Fprintf(&b, "ul.%s%s > li { list-style-type: %s; }\n", markerPrefix, marker, value)
	}
	b.WriteString("ul.studiora-marker-arrow:dir(rtl) > li { list-style-type: \"←  \"; }\nul.studiora-marker-chevron:dir(rtl) > li { list-style-type: \"‹  \"; }\n")
	return b.String()
}

var markerToneSlug = regexp.MustCompile(`^[a-z][a-z0-9-]{0,59}$`)
var markerSizes = map[string]string{"compact": "0.85em", "large": "1.25em"}
var markerGaps = map[string]string{"small": "0.25em", "wide": "0.5em"}

func listMarkerTone(n design.Node, t design.Tokens) string {
	if n.Type != design.NodeList {
		return ""
	}
	slug := n.Prop("markerColor")
	if _, ok := t.Color(slug); ok && markerToneSlug.MatchString(slug) {
		return slug
	}
	return ""
}

func listMarkerSize(n design.Node) string {
	if value := n.Prop("markerScale"); n.Type == design.NodeList && markerSizes[value] != "" {
		return value
	}
	return ""
}

func listMarkerGap(n design.Node) string {
	if value := n.Prop("markerGap"); n.Type == design.NodeList && markerGaps[value] != "" {
		return value
	}
	return ""
}

// ListMarkerAppearanceClass keeps native bullets/numbers and styles only
// their presentation, independent of the list's text styles or glyph choice.
func ListMarkerAppearanceClass(n design.Node, t design.Tokens) string {
	var classes []string
	if tone := listMarkerTone(n, t); tone != "" {
		classes = append(classes, markerPrefix+"color-"+tone)
	}
	if size := listMarkerSize(n); size != "" {
		classes = append(classes, markerPrefix+"size-"+size)
	}
	if gap := listMarkerGap(n); gap != "" {
		classes = append(classes, markerPrefix+"gap-"+gap)
	}
	return strings.Join(classes, " ")
}

// ListMarkerAppearanceCSS applies active token/preset rules deterministically.
// A nested list only gains styles for its own settings, not its parent's.
func ListMarkerAppearanceCSS(d *design.Document, palette func(string) string) string {
	if d == nil {
		return ""
	}
	tones, sizes, gaps := map[string]bool{}, map[string]bool{}, map[string]bool{}
	var inspect func([]design.Node)
	inspect = func(nodes []design.Node) {
		for _, n := range nodes {
			if tone := listMarkerTone(n, d.Tokens); tone != "" {
				tones[tone] = true
			}
			if size := listMarkerSize(n); size != "" {
				sizes[size] = true
			}
			if gap := listMarkerGap(n); gap != "" {
				gaps[gap] = true
			}
			inspect(n.Children)
		}
	}
	for _, p := range d.Pages {
		inspect(p.Nodes)
	}
	for _, p := range d.Parts {
		inspect(p.Nodes)
	}
	for _, p := range d.Templates {
		inspect(p.Nodes)
	}
	var b strings.Builder
	if palette != nil {
		for _, tone := range slices.Sorted(maps.Keys(tones)) {
			fmt.Fprintf(&b, ".%scolor-%s > li::marker { color: %s; }\n", markerPrefix, tone, palette(tone))
		}
	}
	for _, size := range slices.Sorted(maps.Keys(sizes)) {
		fmt.Fprintf(&b, ".%ssize-%s > li::marker { font-size: %s; }\n", markerPrefix, size, markerSizes[size])
	}
	// Native outside markers keep their position; only the item's text
	// content moves inward. Logical padding mirrors correctly in RTL.
	for _, gap := range slices.Sorted(maps.Keys(gaps)) {
		fmt.Fprintf(&b, ".%sgap-%s > li { padding-inline-start: %s; }\n", markerPrefix, gap, markerGaps[gap])
	}
	return b.String()
}

// ListNumberStyle is a known CSS/Gutenberg numbering value, never author CSS.
func ListNumberStyle(n design.Node) string {
	style := n.Prop("numberStyle")
	if n.Type != design.NodeList || n.Prop("ordered") != "true" || style == "decimal" || !slices.Contains(design.ListNumberStyles, style) {
		return ""
	}
	return style
}
