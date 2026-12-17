package html

import (
	"strconv"

	"studiora/internal/domain/design"
)

func (r *renderer) visitorList(n design.Node) (design.VisitorListOptions, string) {
	options, enabled := n.VisitorListOptions()
	if !enabled || r.src.Preview || r.nodeAnchor(n) == "" {
		return design.VisitorListOptions{}, ""
	}
	r.hasVisitorList = true
	attrs := ` data-studiora-visitor-list=""`
	if options.Search {
		attrs += ` data-list-search="true"`
	}
	if options.Categories {
		attrs += ` data-list-categories="true"`
	}
	if options.Initials {
		attrs += ` data-list-initials="true"`
	}
	if options.Batch > 0 {
		attrs += ` data-list-batch="` + strconv.Itoa(options.Batch) + `"`
	}
	return options, attrs
}

func visitorListItemAttrs(n design.Node, options design.VisitorListOptions) string {
	attrs := ""
	if options.Search || options.Initials {
		attrs = ` data-list-title="` + esc(n.Prop("text")) + `"`
	}
	if options.Categories {
		c := n.VisitorListCategory()
		if c.Key != "" {
			attrs += ` data-list-category="` + esc(c.Key) + `" data-list-category-label="` + esc(c.Label) + `"`
		}
	}
	return attrs
}
