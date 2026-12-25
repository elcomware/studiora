package stylecss

import "studiora/internal/domain/design"

// EqualCardsClass marks a row whose cards share one height.
func EqualCardsClass(n design.Node) string {
	if n.LevelsCards() {
		return "studiora-equal-cards"
	}
	return ""
}

// EqualCardsCSS stretches the only element of each column. A column with more
// in it keeps its flow. The row's own alignment would undo the stretch.
const EqualCardsCSS = `.studiora-equal-cards { align-items: stretch !important; }
.studiora-equal-cards > :is(.column, .wp-block-column) { align-self: stretch !important; }
.studiora-equal-cards > :is(.column, .wp-block-column):has(> :only-child) { display: grid; grid-template-columns: minmax(0, 1fr); }
`
