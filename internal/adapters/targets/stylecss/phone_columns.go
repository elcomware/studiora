package stylecss

import "studiora/internal/domain/design"

// PhoneColumnPairsClass opts this row into two mobile tracks without
// changing the document order, desktop widths or WordPress core markup.
func PhoneColumnPairsClass(n design.Node) string {
	if n.Type == design.NodeColumns && n.Prop("mobileColumns") == "pairs" {
		return "studiora-columns-pairs"
	}
	return ""
}

// A native WordPress editor decision to turn stacking off still wins. In
// other themes the unchanged core block keeps its ordinary stack fallback.
const PhoneColumnPairsCSS = `
@media (width < 782px) {
  .columns.studiora-columns-pairs,
  .wp-block-columns.studiora-columns-pairs:not(.is-not-stacked-on-mobile) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  :where(.columns.studiora-columns-pairs > .column,
         .wp-block-columns.studiora-columns-pairs:not(.is-not-stacked-on-mobile) > .wp-block-column) {
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }
}
`
