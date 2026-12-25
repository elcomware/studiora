package stylecss

import (
	"strings"

	"studiora/internal/domain/design"
)

// TableLinesClass marks a table whose lines or caption place the author chose.
func TableLinesClass(n design.Node) string {
	if n.Type != design.NodeTable {
		return ""
	}
	var classes []string
	lines := n.Prop("lines")
	if lines != "" || n.Prop("lineColor") != "" {
		classes = append(classes, "studiora-table-lines")
	}
	if lines != "" {
		classes = append(classes, "is-lines-"+lines)
	}
	if n.Prop("captionPlacement") == "above" {
		classes = append(classes, "is-caption-above")
	}
	if align := n.Prop("captionAlign"); align != "" {
		classes = append(classes, "is-caption-"+align)
	}
	return strings.Join(classes, " ")
}

// TableLinesCSS colours a table's lines, keeps only those between its rows,
// or drops them. A caption is inside the table in static HTML and beside it in
// WordPress.
const TableLinesCSS = `:root .studiora-table-lines :is(thead, tr, th, td) { border-color: var(--table-line, currentColor); }
:root .studiora-table-lines.is-lines-rows :is(thead, tr) { border-width: 0; }
:root .studiora-table-lines.is-lines-rows :is(th, td) { border-width: 0 0 1px; }
:root .studiora-table-lines.is-lines-rows tbody > tr:last-child > * { border-block-end-width: 0; }
:root .studiora-table-lines.is-lines-none :is(thead, tr, th, td) { border-width: 0; }
:root .is-caption-above caption { caption-side: top; padding-block: 0 .5rem; }
:root .wp-block-table.is-caption-above { display: flex; flex-direction: column; }
:root .wp-block-table.is-caption-above > figcaption { order: -1; margin-block: 0; padding-block: 0 .5rem; }
:root .is-caption-left :is(caption, figcaption) { text-align: left; }
:root .is-caption-right :is(caption, figcaption) { text-align: right; }
`
