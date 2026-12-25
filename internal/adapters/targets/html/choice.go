package html

import (
	"fmt"

	"studiora/internal/adapters/targets/choice"
	"studiora/internal/domain/design"
)

// choice writes a native group of radio buttons, so picking works without the
// script. On the canvas the buttons are only drawn: a click there selects or
// writes an option.
func (r *renderer) choice(np string, n design.Node, m, sc string) {
	picked := choice.Picked(n)
	r.choices++
	r.w("<fieldset%s data-choice=\"%s\"%s><legend class=\"%s\"%s>%s</legend><div class=\"%s\">\n", classAttr(choice.Classes(n), sc),
		esc(n.Prop("choiceName")), m, choice.Label, r.writable("text"), esc(n.Prop("text")), choice.Options)
	tag, off := "label", ""
	if r.src.Preview {
		tag, off = "div", ` tabindex="-1" aria-hidden="true" style="pointer-events:none"`
	}
	for i, option := range n.Children {
		value := option.Prop("value")
		if value == "" {
			value = option.Prop("text")
		}
		r.w("<%s%s%s><input type=\"radio\" name=\"studiora-choice-%d\" value=\"%s\"%s%s><span%s>%s</span></%s>\n", tag,
			classAttr(choice.Option, styleClass(option)), r.nodeAttrs(fmt.Sprintf("%s/%d", np, i), option),
			r.choices, esc(value), flag("checked", i == picked), off, r.writable("text"), esc(option.Prop("text")), tag)
	}
	r.w("</div></fieldset>")
}
