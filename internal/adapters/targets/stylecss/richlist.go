package stylecss

import "studiora/internal/domain/design"

func RichListItemCSS(d *design.Document) string {
	if !d.UsesRichListItems() {
		return ""
	}
	return `
:root .studiora-rich-list-item { display: grid; gap: .55em; margin-block: .4em .75em; padding-inline-start: .7em; border-inline-start: 1px solid currentColor; border-color: color-mix(in srgb, currentColor 30%, transparent); overflow-wrap: anywhere; }
:root .studiora-rich-list-item > * { margin: 0; }
:root .studiora-rich-list-item > p { white-space: pre-line; }
:root .studiora-rich-list-item :is(img, figure) { max-inline-size: min(100%, 20rem); block-size: auto; }
:root .studiora-rich-list-item > .studiora-rich-list-badge { inline-size: fit-content; max-inline-size: 100%; font-size: .85em; padding: .125em .45em; border: 1px solid currentColor; border-color: color-mix(in srgb, currentColor 38%, transparent); border-radius: .25em; }
`
}
