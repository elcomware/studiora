package stylecss

import "studiora/internal/domain/design"

func FeatureStateClass(list, item design.Node) string {
	if state := item.FeatureState(); list.FeatureListActive() && state != "" {
		return "studiora-feature-state-" + state
	}
	return ""
}

// Text carries the state independently of these optional native bullets.
func FeatureStateCSS(d *design.Document) string {
	if !d.UsesFeatureStates() {
		return ""
	}
	return `ul > li.studiora-feature-state-included { list-style-type: "✓  "; }
ul > li.studiora-feature-state-excluded { list-style-type: "×  "; }
ul > li.studiora-feature-state-partial { list-style-type: "◐  "; }
`
}
