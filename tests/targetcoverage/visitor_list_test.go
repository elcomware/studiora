package targetcoverage

import (
	"slices"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestVisitorListAdaptersDeclareActualFallback(t *testing.T) {
	src := vocabularySource(t)
	src.Live = false
	src.Kind = project.KindSite
	src.Design.Pages[0].Nodes = append(src.Design.Pages[0].Nodes, design.Node{
		Type: design.NodeList, Props: map[string]string{"anchor": "visitor-guide", "visitorSearch": "true", "visitorCategories": "true", "ordered": "true", "start": "9"},
		Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "Native visitor row", "visitorCategoryKey": "events", "visitorCategoryLabel": "Events"}}},
	})
	ready := src.Design.ForWrite()
	src.Design = &ready
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			id := target.Info().ID
			support := ports.CapabilityNone
			if id == "html" {
				support = ports.CapabilityNative
			}
			if !slices.ContainsFunc(target.Info().Capabilities, func(c ports.Capability) bool {
				return c.Feature == "element.visitorList" && c.Support == support
			}) {
				t.Fatalf("%s has no explicit visitor-list support decision", id)
			}
			note := map[string]string{"wordpress": "visitor-list-native-fallback", "woocommerce": "visitor-list-native-fallback", "drupal": "visitor-list-theme-only"}[id]
			if note != "" && !slices.ContainsFunc(target.Compatibility(src), func(i design.Issue) bool {
				return i.Code == note && strings.HasPrefix(i.Path, "page:")
			}) {
				t.Fatalf("%s must report the loss of visitor controls on the authored list", id)
			}
			if id == "wordpress" || id == "woocommerce" {
				bundles, err := target.Compile(src)
				if err != nil {
					t.Fatal(err)
				}
				found := false
				for _, bundle := range bundles {
					for name, raw := range bundle.Files {
						if strings.Contains(name, "visitor-list") || strings.Contains(string(raw), "data-studiora-visitor-list") {
							t.Fatal("unsupported visitor controls shipped")
						}
						if strings.Contains(string(raw), "Native visitor row") {
							found = true
						}
					}
				}
				if !found {
					t.Fatal("native item disappeared instead of falling back")
				}
			}
		})
	}
}
