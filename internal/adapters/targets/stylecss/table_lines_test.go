package stylecss

import (
	"testing"

	"studiora/internal/domain/design"
)

func TestTableLinesClass(t *testing.T) {
	for want, props := range map[string]map[string]string{
		"":                                   nil,
		"studiora-table-lines":               {"lineColor": "accent"},
		"studiora-table-lines is-lines-rows": {"lines": "rows"},
		"studiora-table-lines is-lines-none": {"lines": "none"},
		"is-caption-above is-caption-left":   {"captionPlacement": "above", "captionAlign": "left"},
	} {
		if got := TableLinesClass(design.Node{Type: design.NodeTable, Props: props}); got != want {
			t.Errorf("%v: %q, want %q", props, got, want)
		}
	}
	if TableLinesClass(design.Node{Type: design.NodeGroup, Props: map[string]string{"lines": "rows"}}) != "" {
		t.Error("only tables have lines")
	}
}
