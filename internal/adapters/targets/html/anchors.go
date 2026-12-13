package html

import (
	"fmt"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func walkNodes(base string, nodes []design.Node, visit func(string, design.Node)) {
	for i, node := range nodes {
		owner := fmt.Sprintf("%s/%d", base, i)
		visit(owner, node)
		walkNodes(owner, node.Children, visit)
	}
}

// pageAnchors follows the parts and content that this template renders. The
// first owner of each fragment stays in the map even when an ID is repeated.
func pageAnchors(d *design.Document, p design.Page, tpl design.Template, duplicate func(string, string, string)) map[string]string {
	owners := make(map[string]string)
	record := func(owner string, node design.Node) {
		anchor := node.Prop("anchor")
		if anchor == "" {
			return
		}
		if first, exists := owners[anchor]; exists {
			if duplicate != nil {
				duplicate(anchor, owner, first)
			}
			return
		}
		owners[anchor] = owner
	}
	walkPart := func(id string) {
		if part, ok := d.Part(id); ok {
			walkNodes("part:"+part.ID, part.Nodes, record)
		}
	}
	walkNodes("template:"+tpl.ID, tpl.Nodes, func(owner string, node design.Node) {
		record(owner, node)
		switch node.Type {
		case design.NodePart:
			walkPart(node.Prop("ref"))
		case design.NodeContent:
			walkNodes("page:"+p.ID, p.Nodes, record)
			if tpl.Sidebar != nil {
				walkPart(tpl.Sidebar.Part)
			}
		}
	})
	return owners
}

func anchorIssues(src ports.Source) []design.Issue {
	var issues []design.Issue
	for _, page := range src.Design.Pages {
		if page.Status != design.PagePublished && !src.Preview {
			continue
		}
		pageAnchors(src.Design, page, src.Design.TemplateFor(page), func(anchor, owner, first string) {
			issues = append(issues, design.Issue{Path: owner, Message: fmt.Sprintf(
				"The anchor %q also appears at %s on page %q. Links to this fragment reach its first occurrence.", anchor, first, page.Slug)})
		})
	}
	return issues
}

func (r *renderer) reserveID(base string) string {
	id := base
	for suffix := 2; ; suffix++ {
		if _, taken := r.fragmentIDs[id]; !taken {
			r.fragmentIDs[id] = ""
			return id
		}
		id = fmt.Sprintf("%s-%d", base, suffix)
	}
}

func (r *renderer) nodeAttrs(owner string, n design.Node) string {
	attrs := r.mark(owner)
	if anchor := n.Prop("anchor"); anchor != "" {
		return ` id="` + esc(anchor) + `"` + attrs
	}
	return attrs
}
