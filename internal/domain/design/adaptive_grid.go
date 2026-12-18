package design

import "strconv"

func (n Node) adaptiveGrid() bool {
	return n.Type == NodeGroup && n.Prop("layout") == "adaptive-grid"
}

// AdaptiveGridMin returns the validated minimum card width in CSS pixels.
func (n Node) AdaptiveGridMin() (int, bool) {
	if !n.adaptiveGrid() {
		return 0, false
	}
	raw := n.Prop("gridMinCardWidth")
	width, err := strconv.Atoi(raw)
	if err != nil || width < 160 || width > 480 || strconv.Itoa(width) != raw {
		return 0, false
	}
	return width, true
}

func (v *validator) adaptiveGrid(path string, n Node) {
	if !n.adaptiveGrid() {
		if n.Prop("gridMinCardWidth") != "" {
			v.add(path, "gridMinCardWidth belongs only to an adaptive grid")
		}
		return
	}
	if v.doc.Schema < AdaptiveGridSchemaVersion {
		v.add(path, "adaptive grid requires schema %d", AdaptiveGridSchemaVersion)
	}
	if _, ok := n.AdaptiveGridMin(); !ok {
		v.add(path, "gridMinCardWidth must be a whole number from 160 to 480")
	}
	for _, prop := range []string{"imageTextLayout", "sectionFrame", "galleryLayout", "pricingData", "faqMode"} {
		if n.Prop(prop) != "" {
			v.add(path, "adaptive grid cannot combine with %s on the same group", prop)
		}
	}
}

// UsesAdaptiveGrid reports whether active content needs adaptive-grid styles.
func (d Document) UsesAdaptiveGrid() bool {
	return d.anyDesignNode(func(n Node) bool {
		_, ok := n.AdaptiveGridMin()
		return ok
	}, false)
}
