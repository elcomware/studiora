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
    align-items: var(--columns-align, stretch);
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  :where(.columns.studiora-columns-pairs > .column,
         .wp-block-columns.studiora-columns-pairs:not(.is-not-stacked-on-mobile) > .wp-block-column) {
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }
}
`

// PhoneColumnScrollClass opts this row into a horizontal overflow region.
func PhoneColumnScrollClass(n design.Node) string {
	if n.Type == design.NodeColumns && n.Prop("mobileColumns") == "scroll" {
		return "studiora-columns-scroll"
	}
	return ""
}

const PhoneColumnScrollCSS = `
.studiora-columns-scroll[tabindex="0"]:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
@media (width < 782px) {
  .columns.studiora-columns-scroll {
    flex-direction: row;
    align-items: var(--columns-align);
  }
  .columns.studiora-columns-scroll,
  .wp-block-columns.studiora-columns-scroll:not(.is-not-stacked-on-mobile) {
    overflow-x: auto;
    max-inline-size: 100%;
    min-inline-size: 0;
  }
  .wp-block-columns.studiora-columns-scroll:not(.is-not-stacked-on-mobile) {
    flex-wrap: nowrap !important;
  }
  .columns.studiora-columns-scroll > .column,
  .wp-block-columns.studiora-columns-scroll:not(.is-not-stacked-on-mobile) > .wp-block-column {
    flex: 0 0 min(12rem, 85%) !important;
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }
}
`
