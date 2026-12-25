package stylecss

import "studiora/internal/domain/design"

// TableLinesClass marks a table whose lines the author chose.
func TableLinesClass(n design.Node) string {
	if n.Type != design.NodeTable || n.Prop("lines") == "" && n.Prop("lineColor") == "" {
		return ""
	}
	class := "studiora-table-lines"
	if lines := n.Prop("lines"); lines != "" {
		class += " is-lines-" + lines
	}
	return class
}

// TableLinesCSS colours a table's lines, keeps only those between its rows,
// or drops them.
const TableLinesCSS = `:root .studiora-table-lines :is(thead, tr, th, td) { border-color: var(--table-line, currentColor); }
:root .studiora-table-lines.is-lines-rows :is(thead, tr) { border-width: 0; }
:root .studiora-table-lines.is-lines-rows :is(th, td) { border-width: 0 0 1px; }
:root .studiora-table-lines.is-lines-rows tbody > tr:last-child > * { border-block-end-width: 0; }
:root .studiora-table-lines.is-lines-none :is(thead, tr, th, td) { border-width: 0; }
`
