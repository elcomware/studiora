package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestColumnsStackOnTabletsOnlyWhenAsked(t *testing.T) {
	row := design.Node{Type: design.NodeColumns}
	if TabletColumnsClass(row) != "" {
		t.Fatal("columns stack on tablets by default")
	}
	row.Props = map[string]string{"tabletColumns": "stack"}
	class := TabletColumnsClass(row)
	for _, builder := range []string{".columns.", ".wp-block-columns."} {
		if !strings.Contains(TabletColumnsCSS, builder+class) {
			t.Errorf("no rule for %s%s", builder, class)
		}
	}
}
