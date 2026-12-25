package stylecss

import (
	"strings"

	"studiora/internal/domain/design"
)

// ToggleClass carries the look of an expandable section's toggle.
func ToggleClass(n design.Node) string {
	if n.Type != design.NodeDetails {
		return ""
	}
	var classes []string
	if style := n.Prop("toggleStyle"); style != "" {
		classes = append(classes, "is-toggle-"+style)
	}
	if mark := n.Prop("toggleMark"); mark != "" {
		classes = append(classes, "is-mark-"+mark)
	}
	if n.Prop("toggleColor") != "" {
		classes = append(classes, "has-toggle-color")
	}
	return strings.Join(classes, " ")
}

// StylesToggles reports a design with an expandable section of its own look.
func StylesToggles(n design.Node) bool { return ToggleClass(n) != "" }

// ToggleCSS draws a toggle as a button and swaps the browser's triangle for
// marks no reader speaks: the summary already says whether it is open.
func (o Options) ToggleCSS(t design.Tokens) string {
	text, background := o.Vars.Color(t.Base.Text), o.Vars.Color(t.Base.Background)
	return `:root :is(.is-toggle-fill, .is-toggle-outline) > summary { display: inline-block; box-sizing: border-box; max-inline-size: 100%; padding: .6em 1.2em; border: 2px solid currentColor; border-radius: 4px; }
:root .is-toggle-fill > summary { background: ` + text + `; color: ` + background + `; border-color: ` + text + `; }
:root [class*="is-mark-"] > summary { list-style: none; }
:root [class*="is-mark-"] > summary::-webkit-details-marker { display: none; }
:root .is-mark-arrow > summary::after { content: ""; display: inline-block; box-sizing: border-box; inline-size: .42em; block-size: .42em; margin-inline-start: .6em; border: solid currentColor; border-width: 0 .1em .1em 0; vertical-align: .15em; transform: translateY(-25%) rotate(45deg); transition: transform .15s; }
:root .is-mark-arrow[open] > summary::after { transform: translateY(25%) rotate(225deg); }
:root .is-mark-plus > summary::after { content: ""; display: inline-block; inline-size: .7em; block-size: .7em; margin-inline-start: .6em; vertical-align: -.04em; background: linear-gradient(currentColor, currentColor) center / 100% .1em no-repeat, linear-gradient(currentColor, currentColor) center / .1em 100% no-repeat; }
:root .is-mark-plus[open] > summary::after { background-size: 100% .1em, 0 0; }
:root .is-mark-play > summary::before { content: ""; display: inline-block; inline-size: .7em; block-size: .8em; margin-inline-end: .6em; vertical-align: -.06em; background: currentColor; clip-path: polygon(0 0, 100% 50%, 0 100%); }
@media (prefers-reduced-motion: reduce) { :root .is-mark-arrow > summary::after { transition: none; } }
`
}

// ToggleDefaults gives button toggles the site-wide look of its buttons.
func (o Options) ToggleDefaults(b *strings.Builder, t design.Tokens) {
	for _, pair := range [][2]string{{"fill", "button"}, {"outline", "button-outline"}} {
		toggle, element := pair[0], pair[1]
		for _, state := range []string{"", ":hover"} {
			if props := t.Elements[element+state]; len(props) > 0 {
				o.Rules(b, t, "", ":root .is-toggle-"+toggle+" > summary"+state, props)
			}
		}
	}
	// A colour of the toggle's own outranks those defaults, and brings back the
	// box where the site's outlined buttons are plain links.
	b.WriteString(":root .has-toggle-color.is-toggle-fill > summary { background: var(--toggle-color); border-color: var(--toggle-color); }\n")
	b.WriteString(":root .has-toggle-color:not(.is-toggle-fill) > summary { color: var(--toggle-color); }\n")
	box := "border: 2px solid var(--toggle-color);"
	if outline := t.Elements["button-outline"]; strings.HasPrefix(outline["borderWidth"], "0") || outline["borderStyle"] == "none" {
		box += " padding: .6em 1.2em;"
	}
	b.WriteString(":root .has-toggle-color.is-toggle-outline > summary { " + box + " }\n")
}
