package stylecss

import (
	"strconv"
	"studiora/internal/domain/design"
)

// ListColumnsClass decorates the native list only with a visible authored count.
func ListColumnsClass(n design.Node) string {
	if columns := n.ActiveListColumns(); columns > 0 {
		return "studiora-list-columns-" + strconv.Itoa(columns)
	}
	return ""
}

const listColumnsCSS = `.studiora-list-columns-2 { column-count: 2; }
.studiora-list-columns-3 { column-count: 3; }
.studiora-list-columns-4 { column-count: 4; }
:is(.studiora-list-columns-2, .studiora-list-columns-3, .studiora-list-columns-4) { column-width: 11rem; column-gap: 2.5rem; column-fill: balance; }
:is(.studiora-list-columns-2, .studiora-list-columns-3, .studiora-list-columns-4) > li { break-inside: avoid-column; }
@media (max-width: 599.98px) {
  :is(.studiora-list-columns-2, .studiora-list-columns-3, .studiora-list-columns-4) { column-count: 1; column-width: auto; }
}
`

// ListColumnsCSS leaves existing exports unchanged unless list flow is authored.
func ListColumnsCSS(d *design.Document) string {
	var enabled func([]design.Node) bool
	enabled = func(nodes []design.Node) bool {
		for _, n := range nodes {
			if ListColumnsClass(n) != "" || enabled(n.Children) {
				return true
			}
		}
		return false
	}
	for _, p := range d.Pages {
		if enabled(p.Nodes) {
			return listColumnsCSS
		}
	}
	for _, p := range d.Parts {
		if enabled(p.Nodes) {
			return listColumnsCSS
		}
	}
	for _, t := range d.Templates {
		if enabled(t.Nodes) {
			return listColumnsCSS
		}
	}
	return ""
}
