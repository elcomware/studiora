package wordpress

import "studiora/internal/domain/design"

func (w *blockWriter) descriptionList(n design.Node) {
	class := join("studiora-definitions studiora-definitions-"+n.DescriptionLayout(), classedName(n))
	w.plainGroup(class, n.Prop("anchor"), func() {
		for _, pair := range n.Children {
			w.plainGroup(join("studiora-definition-row", classedName(pair)), pair.Prop("anchor"), func() {
				w.open("paragraph", nil)
				w.raw("<p><strong>" + esc(pair.Prop("text")) + "</strong></p>")
				w.close("paragraph")
				w.nodes(pair.Children)
			})
		}
	})
}
