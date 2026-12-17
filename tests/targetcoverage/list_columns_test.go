package targetcoverage

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestBalancedListColumnsPreserveNativeSemanticsOrReportOmission(t *testing.T) {
	for _, target := range registeredTargets(t) {
		id := target.Info().ID
		t.Run(id, func(t *testing.T) {
			src := source(t)
			const first, nested, next = "First native column item", "Nested native entry", "Second native column item"
			item := func(text string, children ...design.Node) design.Node {
				return design.Node{Type: design.NodeListItem, Props: map[string]string{"text": text}, Children: children}
			}
			src.Design.Pages[0].Nodes = append(src.Design.Pages[0].Nodes, design.Node{Type: design.NodeList,
				Props:    map[string]string{"listColumns": "4", "ordered": "true", "reversed": "true", "start": "12", "markerScale": "large"},
				Children: []design.Node{item(first, design.Node{Type: design.NodeList, Children: []design.Node{item(nested)}}), item(next)}})
			if id == "drupal" {
				for _, issue := range target.Compatibility(src) {
					if issue.Code == "list-columns-theme-only" && issue.Disposition == "omitted" {
						return
					}
				}
				t.Fatal("Drupal theme did not disclose omission of authored list columns")
			}
			out := compile(t, target, src)
			page := compiledPage(t, target, out, src.Slug)
			for _, want := range []string{"<ol", "reversed", `start="12"`, "studiora-list-columns-4", "studiora-marker-size-large", "<ul", first, nested, next} {
				if !strings.Contains(page, want) {
					t.Errorf("compiled list lacks %q", want)
				}
			}
			if i, j, k := strings.Index(page, first), strings.Index(page, nested), strings.Index(page, next); i < 0 || i >= j || j >= k {
				t.Error("native item/source order not preserved")
			}
			wantClass := "studiora-marker-size-large studiora-list-columns-4"
			if isBlockTheme(out, src.Slug) && (!strings.Contains(page, `"className":"`+wantClass+`"`) ||
				!strings.Contains(page, `class="wp-block-list `+wantClass+`"`)) {
				t.Error("WordPress block attributes and saved native list classes differ")
			}
			for _, want := range []string{"column-count: 4", "column-width: 11rem", "column-gap: 2.5rem", "break-inside: avoid-column", "max-width: 599.98px", "column-count: 1", "column-width: auto"} {
				if !strings.Contains(out.css, want) {
					t.Errorf("compiled CSS lacks %q", want)
				}
			}
		})
	}
}
