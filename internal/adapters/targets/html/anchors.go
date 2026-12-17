package html

import (
	"fmt"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func walkNodes(base string, nodes []design.Node, visit func(string, design.Node)) {
	walkRenderedNodes(base, nodes, func(owner string, node design.Node) bool {
		visit(owner, node)
		return true
	})
}

func walkRenderedNodes(base string, nodes []design.Node, visit func(string, design.Node) bool) {
	for i, node := range nodes {
		owner := fmt.Sprintf("%s/%d", base, i)
		if visit(owner, node) {
			walkRenderedNodes(owner, node.Children, visit)
		}
	}
}

// pageAnchors follows the parts and content that this template renders. The
// first owner of each fragment stays in the map even when an ID is repeated.
func pageAnchors(d *design.Document, p design.Page, tpl design.Template, preview bool, duplicate func(anchor, owner, first, visitorOwner string)) map[string]string {
	owners := make(map[string]string)
	var firstVisitors map[string]bool
	if duplicate != nil && !preview {
		firstVisitors = make(map[string]bool)
	}
	record := func(owner string, node design.Node) {
		anchor := node.Prop("anchor")
		if anchor == "" {
			return
		}
		if first, exists := owners[anchor]; exists {
			if duplicate != nil {
				visitorOwner := ""
				if _, enabled := node.VisitorListOptions(); !preview && enabled {
					visitorOwner = owner
				} else if firstVisitors[anchor] {
					visitorOwner = first
				}
				duplicate(anchor, owner, first, visitorOwner)
			}
			return
		}
		if firstVisitors != nil {
			if _, enabled := node.VisitorListOptions(); enabled {
				firstVisitors[anchor] = true
			}
		}
		owners[anchor] = owner
	}
	walkPart := func(id string) {
		if part, ok := d.Part(id); ok {
			walkNodes("part:"+part.ID, part.Nodes, record)
		}
	}
	walkRenderedNodes("template:"+tpl.ID, tpl.Nodes, func(owner string, node design.Node) bool {
		if !preview && isPostNode(node.Type) {
			return false
		}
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
		return true
	})
	return owners
}

func anchorIssues(src ports.Source) []design.Issue {
	var issues []design.Issue
	for _, page := range src.Design.Pages {
		if page.Status != design.PagePublished && !src.Preview {
			continue
		}
		pageAnchors(src.Design, page, src.Design.TemplateFor(page), src.Preview, func(anchor, owner, first, visitorOwner string) {
			issues = append(issues, design.Issue{Path: owner, Message: fmt.Sprintf(
				"The anchor %q also appears at %s on page %q. Links to this fragment reach its first occurrence.", anchor, first, page.Slug)})
			if visitorOwner != "" {
				issues = append(issues, design.Issue{Path: visitorOwner, Code: "visitor-list-ambiguous-anchor", Disposition: "fallback",
					Message: fmt.Sprintf("List controls are disabled on page %q because %q also identifies another element. All native list items remain available.", page.Slug, anchor)})
			}
		})
	}
	if src.Preview {
		seen := map[string]bool{}
		for _, kind := range []string{"archive", "single"} {
			tpl, _ := postTemplate(src.Design, kind)
			if seen[tpl.ID] {
				continue
			}
			seen[tpl.ID] = true
			pageAnchors(src.Design, design.Page{}, tpl, true, func(anchor, owner, first, _ string) {
				issues = append(issues, design.Issue{Path: owner, Message: fmt.Sprintf(
					"The anchor %q also appears at %s in the %s post preview. Links to this fragment reach its first occurrence.", anchor, first, kind)})
			})
		}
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
	sample := ""
	if r.src.Preview && design.SectionSampleCopy(n) {
		sample = ` data-studiora-sample="true"`
	}
	return sample + r.baseNodeAttrs(owner, n)
}

func (r *renderer) baseNodeAttrs(owner string, n design.Node) string {
	attrs := r.mark(owner)
	if anchor := r.nodeAnchor(n); anchor != "" {
		return ` id="` + esc(anchor) + `"` + attrs
	}
	return attrs
}

func (r *renderer) nodeAnchor(n design.Node) string {
	if r.repeatedPost {
		return ""
	}
	return n.Prop("anchor")
}
