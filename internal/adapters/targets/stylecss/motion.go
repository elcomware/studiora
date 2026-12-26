package stylecss

import (
	"fmt"
	"slices"
	"strings"

	"studiora/internal/domain/design"
)

const (
	entrancePrefix = "studiora-enter-"
	motionAllowed  = "(prefers-reduced-motion: no-preference)"
)

// Animate individual properties so a CSS transform and the design's rotate
// property can still apply. The missing end frame uses the underlying style.
var entranceStart = map[string]string{
	"fade":        "opacity: .35",
	"rise":        "translate: 0 .75rem",
	"zoom":        "scale: .95",
	"slide-left":  "translate: -.75rem 0",
	"slide-right": "translate: .75rem 0",
}

func writeEntranceRules(b *strings.Builder, selector, widthQuery string, props map[string]string) {
	var declarations []string
	if effect := props["animation"]; entranceStart[effect] != "" {
		declarations = append(declarations,
			"animation-name: "+entrancePrefix+effect,
			"animation-duration: 500ms",
			"animation-timing-function: ease-out",
			"animation-iteration-count: 1",
			// The static style remains visible while an authored delay runs.
			"animation-fill-mode: none",
		)
	}
	if delay := props["animationDelay"]; slices.Contains(design.StyleProps["animationDelay"].Values, delay) {
		declarations = append(declarations, "animation-delay: "+delay+"ms")
	}
	if len(declarations) == 0 {
		return
	}
	query := motionAllowed
	if widthQuery != "" {
		query = widthQuery + " and " + query
	}
	fmt.Fprintf(b, "@media %s {\n  %s { %s; }\n}\n", query, selector, strings.Join(declarations, "; "))
}

// WriteEntranceKeyframes writes each entrance used by the design once. A
// target calls it once in its generated stylesheet, alongside Rules output.
func WriteEntranceKeyframes(b *strings.Builder, d *design.Document) {
	used := map[string]string{}
	appears := d.Tokens.ScrollToTop
	add := func(props map[string]string) {
		for k, v := range props {
			key, _ := design.SplitProp(k)
			appears = appears || key == "appears" && v == "scrolled"
			if start := entranceStart[v]; key == "animation" && start != "" {
				used[v] = start
			}
		}
	}
	add(d.Tokens.Body)
	for _, defaults := range d.Tokens.Elements {
		add(defaults)
	}
	for _, rule := range Collect(d) {
		add(rule.Node.Props)
	}
	if appears {
		b.WriteString("@keyframes studiora-appear { from { visibility: hidden; opacity: 0; } to { visibility: visible; } }\n")
	}
	if len(used) == 0 {
		return
	}
	fmt.Fprintf(b, "@media %s {\n", motionAllowed)
	for _, effect := range design.SortedKeys(used) {
		fmt.Fprintf(b, "  @keyframes %s%s { from { %s; } }\n", entrancePrefix, effect, used[effect])
	}
	b.WriteString("}\n")
}

// AppearScrolled is how something that floats over the page stays away until
// the visitor has scrolled. The scroll position drives it, not a script; a
// browser that cannot, or a page too short to scroll, shows it at once.
const AppearScrolled = "animation: studiora-appear 1ms linear both; animation-timeline: scroll(root); animation-range: 420px 500px;"

func (o Options) writeAppearRules(b *strings.Builder, selector, widthQuery string, props map[string]string) {
	rule := ""
	switch props["appears"] {
	case "scrolled":
		rule = AppearScrolled
	case "always":
		rule = "animation: none;"
	}
	// The canvas keeps it in sight, so it can be selected.
	if rule == "" || o.Preview {
		return
	}
	query := "@supports (animation-timeline: scroll())"
	if widthQuery != "" {
		query = "@media " + widthQuery + " { " + query
		rule += " }"
	}
	fmt.Fprintf(b, "%s { %s { %s } }\n", query, selector, rule)
}
