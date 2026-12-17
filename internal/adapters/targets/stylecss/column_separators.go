package stylecss

import "studiora/internal/domain/design"

func ColumnSeparatorClass(n design.Node) string {
	if n.ColumnSeparators() {
		return "studiora-column-separators"
	}
	return ""
}

// ColumnSeparatorCSS uses the same 782px switch as both builders. Only a
// following direct column receives a decorative rule; nested content and
// authored borders are left to their own rules. WordPress's own optional
// never-stack class remains authoritative after editing in its native editor.
const ColumnSeparatorCSS = `
:where(.studiora-column-separators.is-not-stacked-on-mobile > .wp-block-column + .wp-block-column) {
  border-inline-start: 1px solid currentColor;
  border-inline-start-color: color-mix(in srgb, currentColor 28%, transparent);
}
@media (min-width:782px) {
  :where(.studiora-column-separators > .column + .column, .studiora-column-separators > .wp-block-column + .wp-block-column) {
    border-inline-start: 1px solid currentColor;
    border-inline-start-color: color-mix(in srgb, currentColor 28%, transparent);
  }
}
@media (width < 782px) {
  :where(.studiora-column-separators.studiora-columns-keep > .column + .column,
         .studiora-column-separators.studiora-columns-scroll > .column + .column,
         .studiora-column-separators.studiora-columns-scroll:not(.is-not-stacked-on-mobile) > .wp-block-column + .wp-block-column) {
    border-inline-start: 1px solid currentColor;
    border-inline-start-color: color-mix(in srgb, currentColor 28%, transparent);
  }
  :where(.studiora-column-separators.studiora-columns-pairs > .column:nth-child(even),
         .studiora-column-separators.studiora-columns-pairs:not(.is-not-stacked-on-mobile) > .wp-block-column:nth-child(even)) {
    border-inline-start: 1px solid currentColor;
    border-inline-start-color: color-mix(in srgb, currentColor 28%, transparent);
  }
  :where(.studiora-column-separators:not(.studiora-columns-keep, .studiora-columns-pairs, .studiora-columns-scroll) > .column + .column,
         .studiora-column-separators:not(.is-not-stacked-on-mobile, .studiora-columns-pairs, .studiora-columns-scroll) > .wp-block-column + .wp-block-column,
         .studiora-column-separators.studiora-columns-pairs > .column:nth-child(n+3),
         .studiora-column-separators.studiora-columns-pairs:not(.is-not-stacked-on-mobile) > .wp-block-column:nth-child(n+3)) {
    border-block-start: 1px solid currentColor;
    border-block-start-color: color-mix(in srgb, currentColor 28%, transparent);
  }
}
`
