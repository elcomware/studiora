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
	if n.Type != design.NodeList || n.FeatureListActive() || n.Prop("ordered") == "true" || n.ListInlineSeparator() != "" || !slices.Contains(design.ListMarkers, marker) {
		return ""
	}
	return markerPrefix + marker
}

// ListMarkerCSS changes only marker appearance. Fixed strings require no
// custom markup, external icon font, asset, script, or user-provided CSS.
func ListMarkerCSS() string {
	var b strings.Builder
	for _, marker := range design.ListMarkers {
		value := listMarkerToken(marker)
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

// Optical alignment is deliberately limited to two geometric decorators.
func listMarkerOptical(n design.Node) bool {
	return n.Type == design.NodeList && !n.FeatureListActive() && n.Prop("ordered") != "true" && n.Prop("markerAlign") == "optical" &&
		(n.Prop("marker") == "arrow" || n.Prop("marker") == "chevron")
}

// ListMarkerAppearanceClass keeps native bullets/numbers and styles only
// their presentation, independent of the list's text styles or glyph choice.
func ListMarkerAppearanceClass(n design.Node, t design.Tokens) string {
	if n.ListInlineSeparator() != "" {
		return ""
	}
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
	if listMarkerOptical(n) {
		classes = append(classes, markerPrefix+"optical")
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
	opticalTones, opticalSizes := map[string]bool{}, map[string]bool{}
	optical := false
	var inspect func([]design.Node)
	inspect = func(nodes []design.Node) {
		for _, n := range nodes {
			aligned := listMarkerOptical(n)
			optical = optical || aligned
			if tone := listMarkerTone(n, d.Tokens); tone != "" {
				tones[tone] = true
				if aligned {
					opticalTones[tone] = true
				}
			}
			if size := listMarkerSize(n); size != "" {
				sizes[size] = true
				if aligned {
					opticalSizes[size] = true
				}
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
	if optical {
		b.WriteString(opticalCSSStart)
		if palette != nil {
			for _, tone := range slices.Sorted(maps.Keys(opticalTones)) {
				fmt.Fprintf(&b, ".studiora-marker-optical.studiora-marker-color-%s > li { --studiora-optical-ink: %s; }\n", tone, palette(tone))
			}
		}
		for _, size := range slices.Sorted(maps.Keys(opticalSizes)) {
			fmt.Fprintf(&b, ".studiora-marker-optical.studiora-marker-size-%s > li { --studiora-optical-size: %s; }\n", size, markerSizes[size])
		}
		b.WriteString("}\n}\n")
	}
	return b.String()
}

// Keep the real list item/marker and let print, forced color, and older
// browsers paint it natively. The screen-only pseudo-element is decorative.
const opticalCSSStart = `
@media screen and (forced-colors: none) {
@supports (height: 1lh) and (clip-path: polygon(0 0, 100% 0, 100% 100%)) {
ul.studiora-marker-optical > li { position: relative; --studiora-optical-size: 1em; --studiora-optical-ink: currentColor; }
ul.studiora-marker-optical > li::marker { color: transparent; }
ul.studiora-marker-optical > li::before {
  content: ""; position: absolute; pointer-events: none;
  background: var(--studiora-optical-ink);
  inline-size: var(--studiora-optical-size); block-size: var(--studiora-optical-size);
  inset-inline-start: calc(0px - var(--studiora-optical-size) - .25em);
  inset-block-start: calc((1lh - var(--studiora-optical-size)) / 2);
}
ul.studiora-marker-optical.studiora-marker-arrow > li::before {
  clip-path: polygon(0 44%, 60% 44%, 47% 25%, 59% 17%, 100% 50%, 59% 83%, 47% 75%, 60% 56%, 0 56%);
}
ul.studiora-marker-optical.studiora-marker-chevron > li::before {
  clip-path: polygon(31% 23%, 40% 14%, 77% 50%, 40% 86%, 31% 77%, 58% 50%);
}
ul.studiora-marker-optical > li:dir(rtl)::before { transform: scaleX(-1); }
`

// ListNumberStyle is a known CSS/Gutenberg numbering value, never author CSS.
func ListNumberStyle(n design.Node) string {
	style := n.Prop("numberStyle")
	if n.Type != design.NodeList || n.Prop("ordered") != "true" || style == "decimal" || !slices.Contains(design.ListNumberStyles, style) {
		return ""
	}
	return style
}

var markerGlyphs = map[string]string{"arrow": "→", "check": "✓", "star": "★", "diamond": "◆", "dash": "–", "chevron": "›", "cross": "×"}

func listMarkerToken(value string) string {
	if glyph := markerGlyphs[value]; glyph != "" {
		return fmt.Sprintf("%q", glyph+"  ")
	}
	return value
}

// ListItemMarkerClass scopes an override to this direct item in a list
// supporting ordinary markers. Ordered and inline items keep their markup.
func ListItemMarkerClass(list, item design.Node) string {
	if marker := item.ListItemMarker(); list.ShowsItemMarkers() && marker != "" {
		return "studiora-item-marked studiora-item-marker-" + marker
	}
	return ""
}

func ListItemMarkerCSS(d *design.Document) string {
	if !d.UsesListItemMarkers() {
		return ""
	}
	var b strings.Builder
	for _, marker := range design.ListMarkers {
		fmt.Fprintf(&b, "ul > li.studiora-item-marked.studiora-item-marker-%s { list-style-type: %s; }\n", marker, listMarkerToken(marker))
	}
	b.WriteString(`ul > li.studiora-item-marked.studiora-item-marker-arrow:dir(rtl) { list-style-type: "←  "; }
ul > li.studiora-item-marked.studiora-item-marker-chevron:dir(rtl) { list-style-type: "‹  "; }
@media screen and (forced-colors: none) {
  ul.studiora-marker-optical > li.studiora-item-marked::marker { color: var(--studiora-optical-ink, currentColor); }
  ul.studiora-marker-optical > li.studiora-item-marked::before { content: none; }
}
`)
	return b.String()
}
