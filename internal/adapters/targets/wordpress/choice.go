package wordpress

import (
	"strings"

	"studiora/internal/adapters/targets/choice"
	"studiora/internal/domain/design"
)

// choice keeps the question an editable Paragraph and its answers an editable
// List in a Group; the theme's script turns them into radio buttons.
func (w *blockWriter) choice(n design.Node) {
	picked := choice.Picked(n)
	class := join(choice.Classes(n), choice.NamePrefix+n.Prop("choiceName"))
	w.plainGroup(join(class, classedName(n)), n.Prop("anchor"), func() {
		w.open("paragraph", map[string]any{"className": choice.Label})
		w.raw(`<p class="` + choice.Label + `">` + esc(n.Prop("text")) + `</p>`)
		w.close("paragraph")
		w.open("list", map[string]any{"className": choice.Options})
		w.raw(`<ul class="wp-block-list ` + choice.Options + `">`)
		for i, option := range n.Children {
			attrs := map[string]any{}
			c := classed(option, attrs)
			if value := option.Prop("value"); value != "" {
				c = join(c, choice.ValuePrefix+value)
			}
			if i == picked {
				c = join(c, choice.Chosen)
			}
			class := ""
			if c = strings.TrimSpace(c); c != "" {
				attrs["className"], class = c, ` class="`+esc(c)+`"`
			}
			w.open("list-item", attrs)
			w.raw(`<li` + class + `>` + esc(option.Prop("text")) + `</li>`)
			w.close("list-item")
		}
		w.raw(`</ul>`)
		w.close("list")
	})
}
