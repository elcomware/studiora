package targetcoverage

import (
	"slices"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestVisitorListAdaptersDeclareActualRuntimeAndFallback(t *testing.T) {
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
			switch id {
			case "html":
				support = ports.CapabilityNative
			case "wordpress", "woocommerce":
				support = ports.CapabilityEmulated
			}
			if !slices.ContainsFunc(target.Info().Capabilities, func(c ports.Capability) bool {
				return c.Feature == "element.visitorList" && c.Support == support
			}) {
				t.Fatalf("%s has no explicit visitor-list support decision", id)
			}
			note := map[string]string{"wordpress": "visitor-list-theme-runtime", "woocommerce": "visitor-list-theme-runtime", "drupal": "visitor-list-theme-only"}[id]
			if note != "" && !slices.ContainsFunc(target.Compatibility(src), func(i design.Issue) bool {
				return i.Code == note && strings.HasPrefix(i.Path, "page:")
			}) {
				t.Fatalf("%s must describe the authored list’s visitor behavior", id)
			}
			if id == "wordpress" || id == "woocommerce" {
				bundles, err := target.Compile(src)
				if err != nil {
					t.Fatal(err)
				}
				found := false
				for _, bundle := range bundles {
					for name, raw := range bundle.Files {
						if strings.HasSuffix(name, ".xml") && strings.Contains(string(raw), "Native visitor row") &&
							strings.Contains(string(raw), "studiora-vlist-native") && strings.Contains(string(raw), "wp:list-item") {
							found = true
						}
					}
				}
				if !found || len(bundles[0].Files[bundles[0].Root+"/studiora-visitor-list.php"]) == 0 {
					t.Fatal("the editable WXR list or its generated local theme hook disappeared")
				}
			}
		})
	}
}
