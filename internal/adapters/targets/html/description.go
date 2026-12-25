package html

import (
	"fmt"
	"studiora/internal/domain/design"
)

func (r *renderer) descriptionList(np string, n design.Node, attrs, style string) {
	r.w(`<dl%s%s data-description-layout="%s">`, classAttr("studiora-definitions", style), attrs, n.DescriptionLayout())
	for i, pair := range n.Children {
		at := fmt.Sprintf("%s/%d", np, i)
		r.w(`<div%s%s><dt%s>%s</dt><dd>`, classAttr("studiora-definition-row", styleClass(pair)), r.nodeAttrs(at, pair), r.writable("text"), esc(pair.Prop("text")))
		r.nodes(at, pair.Children)
		r.w("</dd></div>")
	}
	r.w("</dl>")
}
