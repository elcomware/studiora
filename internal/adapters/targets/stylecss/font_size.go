package stylecss

import (
	"cmp"
	"maps"

	"studiora/internal/domain/design"
)

// foldFontSize repeats a text size and its limit on every screen size that
// changes one of them, because CSS writes both in one value.
func foldFontSize(byDev map[design.Device]map[string]string) {
	size, limit := byDev[""]["fontSize"], byDev[""]["maxFontSize"]
	fold := func(dev design.Device, size, limit string) (string, string) {
		props := byDev[dev]
		size, limit = cmp.Or(props["fontSize"], size), cmp.Or(props["maxFontSize"], limit)
		if limit != "" && size != "" && (props["fontSize"] != "" || props["maxFontSize"] != "") {
			props = maps.Clone(props)
			props["fontSize"], props["maxFontSize"] = size, limit
			byDev[dev] = props
		}
		return size, limit
	}
	fold(design.DeviceMobile, size, limit)
	for _, bp := range design.Breakpoints {
		size, limit = fold(bp.Device, size, limit)
	}
}
