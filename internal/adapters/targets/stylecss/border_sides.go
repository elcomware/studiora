package stylecss

import (
	"maps"
	"strings"

	"studiora/internal/domain/design"
)

// foldBorderSides turns borderSides into a border width per edge, so a later
// screen size that changes only the width or only the edges keeps the other.
// Corners go square, because a rounded corner curls an edge that stops there;
// an authored radius still applies.
func foldBorderSides(byDev map[design.Device]map[string]string) {
	tiers := []design.Device{""}
	for _, bp := range design.Breakpoints {
		tiers = append(tiers, bp.Device)
	}
	uses := false
	for _, props := range byDev {
		uses = uses || props["borderSides"] != ""
	}
	if !uses {
		return
	}
	fold := func(props map[string]string, width, sides, radius string) map[string]string {
		if props["borderWidth"] == "" && props["borderSides"] == "" {
			return props
		}
		props = maps.Clone(props)
		delete(props, "borderSides")
		if sides == "" {
			return props
		}
		if width == "" {
			width = "1px"
		}
		// Four widths, as CSS reads one to four of them.
		widths := strings.Fields(width)
		for len(widths) < 4 {
			widths = append(widths, widths[max(0, len(widths)-2)])
		}
		edges := []string{"top", "right", "bottom", "left"}
		for i, edge := range edges {
			edges[i] = "0"
			if sides == "all" || strings.Contains(" "+sides+" ", " "+edge+" ") {
				edges[i] = widths[i]
			}
		}
		props["borderWidth"] = strings.Join(edges, " ")
		if radius == "" && sides != "all" {
			props["borderRadius"] = "0"
		}
		return props
	}
	or := func(value, inherited string) string {
		if value != "" {
			return value
		}
		return inherited
	}
	base := byDev[""]
	if phone := byDev[design.DeviceMobile]; phone != nil {
		byDev[design.DeviceMobile] = fold(phone, or(phone["borderWidth"], base["borderWidth"]),
			or(phone["borderSides"], base["borderSides"]), or(phone["borderRadius"], base["borderRadius"]))
	}
	width, sides, radius := "", "", ""
	for _, dev := range tiers {
		props := byDev[dev]
		if props == nil {
			continue
		}
		width, sides, radius = or(props["borderWidth"], width), or(props["borderSides"], sides), or(props["borderRadius"], radius)
		byDev[dev] = fold(props, width, sides, radius)
	}
}
