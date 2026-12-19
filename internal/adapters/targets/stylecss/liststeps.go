package stylecss

import (
	"fmt"
	"strconv"
	"strings"
	"studiora/internal/domain/design"
)

func StepListClass(n design.Node) string {
	style := n.StepListStyle()
	if style == "" {
		return ""
	}
	classes := "studiora-steps studiora-steps-" + style
	if counter := ListNumberStyle(n); counter != "" {
		classes += " studiora-step-number-" + counter
	}
	switch maxStepLabel(n) {
	case 0, 1, 2:
		if flatHorizontalSteps(n) {
			classes += " studiora-steps-horizontal"
		}
	case 3, 4, 5, 6:
		classes += " studiora-step-label-wide"
	default:
		classes += " studiora-step-label-native"
	}
	return classes
}

func StepListCSS(d *design.Document) string {
	if !d.UsesStepLists() {
		return ""
	}
	var b strings.Builder
	for _, style := range design.ListNumberStyles {
		if style != "" && style != "decimal" {
			fmt.Fprintf(&b, "ol.studiora-step-number-%s { --studiora-step-counter: %s; }\n", style, style)
		}
	}
	b.WriteString(`
ol.studiora-step-label-wide > li, ol.studiora-step-label-native > li { list-style-position: inside; }
ol.studiora-step-label-native > li::marker { font-size: min(1em, .8rem); }
ol:is(.studiora-step-label-wide, .studiora-step-label-native) > li > :is(ol, ul) { list-style-position: outside; }
@media screen and (forced-colors: none) {
@supports (content: counter(list-item) / "") {
ol.studiora-steps:not(.studiora-step-label-wide, .studiora-step-label-native)[class] {
  --studiora-step-width: 2rem; --studiora-step-gap: .65rem; --studiora-step-inset: calc(-1 * var(--studiora-step-width) - .65rem);
  padding-inline-start: 3rem;
}
`)
	compact := "ol.studiora-steps:not(.studiora-step-label-wide, .studiora-step-label-native)"
	wide := "ol.studiora-steps.studiora-step-label-wide"
	b.WriteString(strings.ReplaceAll(stepDecoration, "@list", compact))
	b.WriteString(`
@supports (container-type: inline-size) {
ol.studiora-steps.studiora-step-label-wide { container-type: inline-size; }
@container (min-width: 12rem) {
ol.studiora-steps.studiora-step-label-wide > li {
  --studiora-step-width: 6rem; --studiora-step-gap: .65rem; --studiora-step-inset: 0px;
  padding-inline-start: calc(var(--studiora-step-width) + .65rem);
  list-style-position: outside;
}
`)
	b.WriteString(strings.ReplaceAll(stepDecoration, "@list", wide))
	b.WriteString("}\n}\n}\n}\n")
	if d.UsesHorizontalSteps() {
		b.WriteString(horizontalStepsCSS())
	}
	return b.String()
}

// A nested or compound sequence remains a real vertical list. Short label
// geometry is also checked by StepListClass before this class is exposed.
func flatHorizontalSteps(n design.Node) bool {
	if !n.WantsHorizontalSteps() || len(n.Children) < 2 || len(n.Children) > 5 {
		return false
	}
	for _, c := range n.Children {
		if c.Type != design.NodeListItem || len(c.Children) != 0 {
			return false
		}
	}
	return true
}

func horizontalStepsCSS() string {
	var b strings.Builder
	const root = "ol.studiora-steps-horizontal[class]"
	b.WriteString(`
@media screen and (forced-colors: none) {
@supports (container-type: inline-size) and (content: counter(list-item) / "") and selector(:has(> li)) {
ol.studiora-steps-horizontal[class] { container-type: inline-size; display: flex; flex-flow: row wrap; }
ol.studiora-steps-horizontal[class] > li { flex: 0 1 100%; overflow-wrap: anywhere; }
`)
	for _, rangeLimit := range []struct{ width, count string }{
		{"35rem", ":has(> li:nth-child(2)):not(:has(> li:nth-child(5)))"},
		{"48rem", ":has(> li:nth-child(5)):not(:has(> li:nth-child(6)))"},
	} {
		target := root + rangeLimit.count + ":not(:has(> li > ol, > li > ul))"
		fmt.Fprintf(&b, "@container (min-width: %s) {\n", rangeLimit.width)
		fmt.Fprintf(&b, "%s > li { flex: 1 1 0; min-inline-size: 0; margin: 0; padding-block-start: 2.5rem; padding-inline-end: 1rem; --studiora-step-inset: 0px; }\n", target)
		fmt.Fprintf(&b, "%s > li:not(:last-child)::after { inset-inline-start: 2rem; inset-inline-end: 0; inset-block-start: calc(1rem - 1px); inset-block-end: auto; inline-size: auto; block-size: 2px; }\n", target)
		b.WriteString("}\n")
	}
	b.WriteString("}\n}\n")
	return b.String()
}

// Tall badges stay round at short lengths; wider ones are deliberately capsules.
// An oversized number or a very narrow column gets unmasked native numbering.
const stepDecoration = `
@list > li {
  position: relative; min-block-size: 2rem;
  margin-block-end: var(--studiora-step-gap);
}
@list > li:last-child { margin-block-end: 0; }
@list > li::marker { color: transparent; }
@list > li::before {
  content: counter(list-item, var(--studiora-step-counter, decimal)) / "";
  position: absolute; inset-inline-start: var(--studiora-step-inset); inset-block-start: 0;
  inline-size: var(--studiora-step-width); block-size: 2rem;
  display: grid; place-items: center; color: currentColor; background: Canvas;
  border: 1px solid currentColor; box-sizing: border-box;
  font: 650 1rem/1 ui-monospace, monospace; pointer-events: none; z-index: 1;
}
@list.studiora-steps-circle > li::before { border-radius: 999px; }
@list.studiora-steps-square > li::before { border-radius: 2px; }
@list.studiora-steps-large > li::before { font-size: 1.35rem; border-color: transparent; }
@list > li:not(:last-child)::after {
  content: ""; position: absolute; pointer-events: none;
  inset-inline-start: calc(var(--studiora-step-inset) + .5 * var(--studiora-step-width) - 1px);
  inset-block-start: 2rem; inset-block-end: calc(-1 * var(--studiora-step-gap));
  inline-size: 2px; background: currentColor;
}
`

// Classify rendered counter lengths; HTML still owns the actual value and display.
// Native alphabetic and Roman styles use decimal outside their defined range.
func maxStepLabel(n design.Node) int {
	count := len(n.Children)
	step, begin := 1, 1
	if n.Prop("reversed") == "true" {
		step, begin = -1, count
	}
	if start, err := strconv.Atoi(n.Prop("start")); err == nil && start > 0 {
		begin = start
	}
	tier := 0
	style := n.Prop("numberStyle")
	for i := 0; i < count; i++ {
		tier = max(tier, stepLabelLength(begin+i*step, style))
		if tier > 6 {
			return tier
		}
	}
	return tier
}

func stepLabelLength(value int, style string) int {
	switch style {
	case "upper-alpha", "lower-alpha":
		if value > 0 {
			length := 0
			for value > 0 {
				value = (value - 1) / 26
				length++
			}
			return length
		}
	case "upper-roman", "lower-roman":
		if value > 0 && value <= 3999 {
			digit := [...]int{0, 1, 2, 3, 2, 1, 2, 3, 4, 2}
			return value/1000 + digit[value/100%10] + digit[value/10%10] + digit[value%10]
		}
	case "decimal-leading-zero":
		if value >= 0 && value < 10 {
			return 2
		}
		if value < 0 && value > -10 {
			return 3
		}
	}
	return len(strconv.Itoa(value))
}
