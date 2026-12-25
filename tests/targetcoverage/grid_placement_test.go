package targetcoverage

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/tests/fidelity/fixtures/gridplacement"
)

func TestGridPlacementCompatibilityNamesActualFallback(t *testing.T) {
	for _, target := range registeredTargets(t) {
		id := target.Info().ID
		t.Run(id, func(t *testing.T) {
			src := source(t)
			src.Design.Pages[0].Nodes = []design.Node{gridplacement.Magazine()}
			d := src.Design.ForWrite()
			src.Design = &d
			capable := false
			for _, issue := range target.Compatibility(src) {
				if issue.Path == "page:home/0" &&
					isWordPressGridTarget(id) && issue.Code == "grid-span-stack-only" && issue.Disposition == "fallback" {
					capable = true
				}
			}
			if !capable && isWordPressGridTarget(id) {
				t.Error("target must report the span behavior where it was authored")
			}
			got := compile(t, target, src)
			out := compiledPage(t, target, got, src.Slug)
			if strings.Index(out, "Leading spanned story") < 0 || strings.Index(out, "Aside spanned story") <= strings.Index(out, "Leading spanned story") ||
				strings.Index(out, "Closing spanned story") <= strings.Index(out, "Aside spanned story") {
				t.Fatal("target broke authored order")
			}
			if isWordPressGridTarget(id) && (!strings.Contains(out, `"orientation":"vertical"`) || strings.Contains(out, "data-grid-placement") ||
				strings.Contains(out, "--studiora-column-span") || strings.Count(out, `<!-- wp:group`) != 4) {
				t.Error("native fallback must emit one vertical Group with only the three editable populated Groups")
			}
		})
	}
}

func isWordPressGridTarget(id string) bool { return id == "wordpress" || id == "woocommerce" }
