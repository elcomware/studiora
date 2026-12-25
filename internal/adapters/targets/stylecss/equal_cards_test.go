package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestEqualCards(t *testing.T) {
	row := design.Node{Type: design.NodeColumns, Props: map[string]string{}}
	if EqualCardsClass(row) != "" {
		t.Error("an ordinary row gained the class")
	}
	row.Props["cardHeights"] = "equal"
	class := EqualCardsClass(row)
	if class == "" || !strings.Contains(EqualCardsCSS, "."+class+" >") {
		t.Errorf("class %q has no rule", class)
	}
}
