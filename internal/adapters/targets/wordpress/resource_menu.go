package wordpress

import (
	"maps"
	"studiora/internal/domain/design"
)

// Native WordPress and WooCommerce get a plain editable snapshot, not a
// navigation block and not icons or HTML stored as authored rich text.
func (w *blockWriter) resourceMenu(node design.Node) {
	plan, err := design.ProjectResourceMenu(*w.doc, node.Prop("menu"))
	if err != nil || len(plan.Entries) == 0 {
		return
	}
	var items func([]design.ResourceEntry) []design.Node
	items = func(entries []design.ResourceEntry) []design.Node {
		out := make([]design.Node, 0, len(entries))
		for _, e := range entries {
			href := e.URL
			if e.PageID != "" {
				href = w.pageURL(e.PageID)
				if e.Anchor != "" {
					href += "#" + e.Anchor
				}
			}
			text := design.InlineRich([]design.Inline{{Tag: "a", Href: href, Children: []design.Inline{{Text: e.Label}}}})
			li := design.Node{Type: design.NodeListItem, Props: map[string]string{"text": e.Label, "rich": text}}
			if len(e.Children) > 0 {
				li.Children = []design.Node{{Type: design.NodeList, Children: items(e.Children)}}
			}
			out = append(out, li)
		}
		return out
	}
	w.list(design.Node{Type: design.NodeList, Props: maps.Clone(node.Props), Children: items(plan.Entries)})
}
