package wordpress

import (
	"fmt"
	"maps"
	"slices"
	"strings"

	"studiora/internal/domain/design"
)

func postBlock(kind design.NodeType) string {
	switch kind {
	case design.NodePostTitle:
		return "post-title"
	case design.NodePostDate:
		return "post-date"
	case design.NodePostAuthor:
		return "post-author"
	case design.NodePostCategories:
		return "post-terms"
	case design.NodePostExcerpt:
		return "post-excerpt"
	case design.NodePostImage:
		return "post-featured-image"
	case design.NodePostReadMore:
		return "read-more"
	case design.NodePagination:
		return "query-pagination"
	default:
		return ""
	}
}

func (w *blockWriter) postField(n design.Node) {
	attrs := map[string]any{}
	switch n.Type {
	case design.NodePostTitle:
		attrs["className"] = "studiora-post-title"
		if level := n.Prop("level"); level != "" {
			attrs["level"] = atoi(level)
		}
		if n.Prop("link") == "true" {
			attrs["isLink"] = true
		}
	case design.NodePostDate:
		attrs["className"] = "studiora-post-meta"
	case design.NodePostAuthor:
		attrs["className"] = "studiora-post-meta"
		attrs["showAvatar"], attrs["showBio"] = false, false
	case design.NodePostCategories:
		attrs["className"] = "studiora-post-meta"
		attrs["term"] = "category"
	case design.NodePostExcerpt:
		if words := n.Prop("words"); words != "" {
			attrs["excerptLength"] = atoi(words)
		}
	case design.NodePostImage:
		if ratio := n.Prop("ratio"); ratio != "" {
			attrs["aspectRatio"] = strings.ReplaceAll(ratio, ":", " / ")
		}
		if n.Prop("link") == "true" {
			attrs["isLink"] = true
		}
	case design.NodePostReadMore:
		if label := n.Prop("text"); label != "" {
			attrs["content"] = esc(label)
		}
	}
	classed(n, attrs)
	dynamicAnchor(n, attrs)
	w.void(postBlock(n.Type), attrs)
}

func (w *blockWriter) pageTitle(n design.Node) {
	attrs := map[string]any{"level": 1}
	block := "post-title"
	if w.tpl != nil && (w.tpl.ID == "archive" || w.tpl.ID == "search") {
		block = "query-title"
		attrs["type"], attrs["showPrefix"] = w.tpl.ID, false
	}
	classed(n, attrs)
	dynamicAnchor(n, attrs)
	w.void(block, attrs)
}

func inheritsPostList(n design.Node) bool { return n.Prop("source") != "latest" }

// postList keeps pagination beside the post template in the same Query
// block so core supplies matching result counts and page URLs.
func (w *blockWriter) postList(n design.Node, after []design.Node) {
	query := map[string]any{"inherit": inheritsPostList(n), "postType": "post", "orderBy": "date", "order": "desc"}
	if !inheritsPostList(n) {
		count := atoi(n.Prop("count"))
		if count == 0 {
			count = 10
		}
		query["perPage"] = count
	}
	attrs := map[string]any{"query": query, "queryId": w.nextQueryID(), "className": "studiora-post-list"}
	class := join("wp-block-query studiora-post-list", classed(n, attrs))
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("query", attrs)
	w.raw(`<div class="` + class + `"` + id + `>`)

	template := map[string]any{"layout": map[string]any{"type": "flow"}}
	if n.Prop("layout") == "grid" {
		columns := atoi(n.Prop("columns"))
		if columns == 0 {
			columns = 3
		}
		template["layout"] = map[string]any{"type": "grid", "columnCount": columns}
	}
	w.open("post-template", template)
	var pagination []design.Node
	for _, child := range n.Children {
		if child.Type == design.NodePagination {
			pagination = append(pagination, child)
		} else {
			w.node(withoutRepeatedAnchors(child))
			w.b.WriteByte('\n')
		}
	}
	w.close("post-template")
	for _, pager := range append(pagination, after...) {
		w.pagination(pager)
	}
	w.raw("</div>")
	w.close("query")
}

func withoutRepeatedAnchors(n design.Node) design.Node {
	if n.Prop("anchor") != "" {
		n.Props = maps.Clone(n.Props)
		delete(n.Props, "anchor")
	}
	n.Children = slices.Clone(n.Children)
	for i, child := range n.Children {
		n.Children[i] = withoutRepeatedAnchors(child)
	}
	return n
}

func (w *blockWriter) pagination(n design.Node) {
	attrs := map[string]any{"className": "studiora-pagination"}
	classed(n, attrs)
	dynamicAnchor(n, attrs)
	w.open("query-pagination", attrs)
	if n.Prop("style") == "prev-next" {
		w.void("query-pagination-previous", nil)
		w.void("query-pagination-next", nil)
	} else {
		w.void("query-pagination-numbers", nil)
	}
	w.close("query-pagination")
}

func postIssues(d *design.Document) []design.Issue {
	var issues []design.Issue
	var visit func(string, []design.Node, design.NodeType, bool)
	visit = func(base string, nodes []design.Node, parent design.NodeType, repeated bool) {
		followsList := false
		for i, n := range nodes {
			at := fmt.Sprintf("%s/%d", base, i)
			issue := func(message string) { issues = append(issues, design.Issue{Path: at, Message: message}) }
			if repeated && !(parent == design.NodePostList && n.Type == design.NodePagination) {
				if n.Prop("anchor") != "" {
					issue("An anchor inside a post-list row is repeated for every post. Put the anchor on the post-list itself.")
				}
				if n.Type == design.NodePart {
					if part, ok := d.Part(n.Prop("ref")); ok {
						walkAnchorNodes("part:"+part.ID, part.Nodes, func(owner string, node design.Node) {
							if node.Prop("anchor") != "" {
								issues = append(issues, design.Issue{Path: owner, Message: fmt.Sprintf(
									"The anchor %q repeats because the part is referenced inside the post-list at %s.", node.Prop("anchor"), at)})
							}
						})
					}
				}
			}
			switch n.Type {
			case design.NodePostList:
				if inheritsPostList(n) && n.Prop("count") != "" {
					issue("WordPress uses the main query's post count for source: current. Set the count in Reading settings or use source: latest.")
				}
				if n.Prop("layout") != "grid" && n.Prop("columns") != "" {
					issue("Post-list columns take effect only with the grid layout.")
				}
				followsList = true
			case design.NodePagination:
				if !followsList && parent != design.NodePostList {
					issue("WordPress pagination needs a post-list immediately before it in the same container, or inside that post-list.")
				}
			default:
				followsList = false
			}
			visit(at, n.Children, n.Type, repeated || n.Type == design.NodePostList)
		}
	}
	for _, tpl := range d.Templates {
		visit("template:"+tpl.ID, tpl.Nodes, "", false)
	}
	return issues
}
