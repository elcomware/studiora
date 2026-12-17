package stylecss

import "studiora/internal/domain/design"

func ListInlineClass(n design.Node) string {
	if separator := n.ListInlineSeparator(); separator != "" {
		return "studiora-list-inline studiora-list-inline-" + separator
	}
	return ""
}

// Native list items wrap naturally; only the mark before a later item is
// painted. At the start of a wrapped line that mark falls beyond the clip.
// The padding keeps a normal keyboard focus outline inside the clip.
const listInlineCSS = `ul.studiora-list-inline:is(.list,.wp-block-list) { display:flex;flex-wrap:wrap;gap:.375rem 1.5rem;overflow:clip;margin-inline:-.25rem;padding:.25rem; }
ul.studiora-list-inline > li { position:relative;min-inline-size:0;max-inline-size:100%;overflow-wrap:anywhere; }
ul.studiora-list-inline > li::marker { content:""; }
ul.studiora-list-inline > li+li::before { content:"";position:absolute;inset-inline-start:-.75rem;inset-block-start:.7em;inline-size:.25rem;block-size:.25rem;border-radius:50%;background:currentColor;translate:-50% -50%;pointer-events:none; }
ul.studiora-list-inline:dir(rtl) > li+li::before { translate:50% -50%; }
ul.studiora-list-inline:is(.studiora-list-inline-bar,.studiora-list-inline-slash) > li+li::before { inline-size:2px;block-size:.75rem;border-radius:0; }
ul.studiora-list-inline.studiora-list-inline-slash > li+li::before { rotate:20deg; }
@media(forced-colors:active){ul.studiora-list-inline > li+li::before { background:CanvasText;forced-color-adjust:none; }}
`

func ListInlineCSS(d *design.Document) string {
	var enabled func([]design.Node) bool
	enabled = func(nodes []design.Node) bool {
		for _, n := range nodes {
			if n.ListInlineSeparator() != "" || enabled(n.Children) {
				return true
			}
		}
		return false
	}
	for _, p := range d.Pages {
		if enabled(p.Nodes) {
			return listInlineCSS
		}
	}
	for _, p := range d.Parts {
		if enabled(p.Nodes) {
			return listInlineCSS
		}
	}
	for _, t := range d.Templates {
		if enabled(t.Nodes) {
			return listInlineCSS
		}
	}
	return ""
}
