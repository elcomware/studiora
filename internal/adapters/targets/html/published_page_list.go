package html

import "studiora/internal/domain/design"

func (r *renderer) publishedPageList(node design.Node, attrs, style string) {
	list, err := design.ProjectPublishedPageList(*r.doc, r.pageCur.ID, node)
	if err != nil {
		return
	}
	if len(list.Items) == 0 {
		if list.Empty != "" {
			r.w("<p%s%s>%s</p>", classAttr("published-page-list-empty", style), attrs, esc(list.Empty))
		}
		return
	}
	r.w("<ul%s%s>", classAttr("published-page-list", style), attrs)
	for _, row := range list.Items {
		page, ok := r.doc.Page(row.PageID)
		if !ok || page.Status != design.PagePublished {
			continue
		}
		r.w("<li>")
		if list.BadgeBefore && list.Badge != "" {
			r.w(`<span class="published-page-list-badge">%s</span> `, esc(list.Badge))
		}
		r.w(`<a href="%s">%s</a>`, esc(r.exactPageHref(page)), esc(row.Title))
		if !list.BadgeBefore && list.Badge != "" {
			r.w(` <span class="published-page-list-badge">%s</span>`, esc(list.Badge))
		}
		r.w("</li>")
	}
	r.w("</ul>")
}
