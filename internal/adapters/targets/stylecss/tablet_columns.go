package stylecss

import "studiora/internal/domain/design"

// TabletColumnsClass keeps a row stacked until the desktop size.
func TabletColumnsClass(n design.Node) string {
	if n.StacksOnTablets() {
		return "studiora-columns-tablet-stack"
	}
	return ""
}

// TabletColumnsCSS covers the widths between the phone rules and a desktop.
// Column widths are set per device or inline, so stacking has to outrank them.
const TabletColumnsCSS = `
@media (782px <= width < 1024px) {
  .columns.studiora-columns-tablet-stack { flex-direction: column; align-items: stretch; }
  .columns.studiora-columns-tablet-stack > .column { flex: none !important; }
  .wp-block-columns.studiora-columns-tablet-stack { flex-wrap: wrap !important; }
  .wp-block-columns.studiora-columns-tablet-stack > .wp-block-column { flex: 0 0 100% !important; }
  .studiora-columns-tablet-stack.studiora-column-separators > :is(.column + .column, .wp-block-column + .wp-block-column) {
    border-inline-start: 0;
    border-block-start: 1px solid color-mix(in srgb, currentColor 28%, transparent);
  }
}
`
