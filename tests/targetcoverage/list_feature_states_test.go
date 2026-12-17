package targetcoverage

import (
	"strings"
	"studiora/internal/domain/design"
	"testing"
)

func TestFeatureStatesStayAsMeaningfulNativeListText(t *testing.T) {
	for _, target := range registeredTargets(t) {
		id := target.Info().ID
		t.Run(id, func(t *testing.T) {
			src := source(t)
			if src.Design.Site == nil {
				src.Design.Site = &design.Site{}
			}
			src.Design.Site.Language = "fr"
			parent := design.Node{Type: design.NodeList, Props: map[string]string{"featureList": "true", "marker": "chevron", "markerAlign": "optical"}}
			parent.Children = []design.Node{
				{Type: design.NodeListItem, Props: map[string]string{"featureState": "included", "text": "Assistance"}},
				{Type: design.NodeListItem, Props: map[string]string{"featureState": "excluded", "text": "Livraison express", "rich": `Livraison <a href="#assistance">express</a>`, "itemMarker": "star"},
					Children: []design.Node{{Type: design.NodeList, Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "Un détail conservé"}}}}}},
				{Type: design.NodeListItem, Props: map[string]string{"featureState": "partial", "text": "Sauvegarde"}},
			}
			dormant := parent
			dormant.Props = map[string]string{"featureList": "true", "ordered": "true", "start": "4"}
			dormant.Children = []design.Node{{Type: design.NodeListItem, Props: map[string]string{"featureState": "included", "text": "Le numéro quatre"}}}
			src.Design.Pages[0].Nodes = []design.Node{parent, dormant}
			d := src.Design.ForWrite()
			src.Design = &d
			out := compile(t, target, src)
			if id == "drupal" {
				found := false
				for _, issue := range target.Compatibility(src) {
					found = found || issue.Code == "feature-list-theme-only"
				}
				if !found {
					t.Error("theme must report the omitted authored feature list")
				}
				return
			}
			page := compiledPage(t, target, out, src.Slug)
			for _, wanted := range []string{"Inclus</strong>", "Non inclus</strong>", "Partiellement inclus</strong>", "Un détail conservé", "Le numéro quatre", "<a href=", `start="4"`, "studiora-feature-state-excluded"} {
				if !strings.Contains(page, wanted) {
					t.Errorf("lost %q", wanted)
				}
			}
			for _, forbidden := range []string{"studiora-item-marker-star", "studiora-marker-optical", "Included</strong>"} {
				if strings.Contains(page, forbidden) {
					t.Errorf("unrelated decoration active: %q", forbidden)
				}
			}
			if count := strings.Count(page, "Inclus</strong>"); count != 1 {
				t.Errorf("feature label leaked to ordered list: %d", count)
			}
			if isWordPressGridTarget(id) && !strings.Contains(page, `"className":"studiora-feature-state-excluded"`) {
				t.Error("per-state class did not use standard editable native list-item markup")
			}
		})
	}
}
