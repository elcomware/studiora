package targetcoverage

import (
	"strings"
	"studiora/internal/domain/design"
	"testing"
)

func TestResourceMenuModeBindsTheCurrentMenuWithHonestNativeFallback(t *testing.T) {
	for _, target := range registeredTargets(t) {
		id := target.Info().ID
		t.Run(id, func(t *testing.T) {
			s := source(t)
			d := s.Design
			d.Site = &design.Site{Language: "fr", Direction: "rtl", SEO: &design.SiteSEO{BaseURL: "https://community.example.test"}}
			home := d.Pages[0].ID
			d.Pages[0].Nodes = []design.Node{
				{Type: design.NodeHeading, Props: map[string]string{"anchor": "hours", "text": "Hours"}},
				{Type: design.NodeMenu, Props: map[string]string{"menu": "main", "menuDisplay": "resources", "overlay": "always", "submenu": "mega", "anchor": "resources-mode"}},
			}
			d.Menus = []design.Menu{{ID: "main", Name: "Resources", Items: []design.MenuItem{
				{Label: "Current hours", Page: home, Anchor: "hours", Icon: "globe"},
				{Label: "Published library", URL: "https://library.example.test", Items: []design.MenuItem{{Label: "Library catalog", URL: "https://library.example.test/catalog"}}},
				{Label: "Contact the library", URL: "mailto:library@example.test"},
			}}}
			fixed := d.ForWrite()
			s.Design = &fixed
			out := compile(t, target, s)
			if id == "drupal" {
				for _, notice := range target.Compatibility(s) {
					if notice.Code == "resource-menu-theme-only" {
						return
					}
				}
				t.Fatal("missing explicit theme-only resource content omission")
			}
			markup := compiledPage(t, target, out, s.Slug)
			for _, want := range []string{"resources-mode", "Current hours", "Published library", "Library catalog", "Contact the library", "/catalog", "#hours"} {
				if !strings.Contains(markup, want) {
					t.Errorf("missing %s", want)
				}
			}
			if isWordPressGridTarget(id) {
				for _, want := range []string{"<!-- wp:list", "<!-- wp:list-item", "mailto:library@example.test"} {
					if !strings.Contains(markup, want) {
						t.Errorf("missing editable native %s", want)
					}
				}
				if strings.Contains(markup, "aria-describedby") {
					t.Fatal("static presentation leaked into native inline snapshot")
				}
				found := false
				for _, notice := range target.Compatibility(s) {
					found = found || notice.Code == "resource-menu-native-snapshot"
				}
				if !found {
					t.Fatal("missing WordPress/Woo native snapshot notice")
				}
			} else {
				for _, want := range []string{"studiora-resource-list", "studiora-resource-mark", "Site externe", "aria-describedby", "aria-hidden", "<ul"} {
					if !strings.Contains(markup, want) {
						t.Errorf("missing static resource detail %s", want)
					}
				}
				if at := strings.Index(markup, "studiora-resource-list"); at >= 0 {
					if end := strings.Index(markup[at:], "</nav>"); end >= 0 {
						markup = markup[at : at+end]
					}
				}
				for _, avoid := range []string{"has-studiora-mega", "menu-overlay", "target=\"_blank\""} {
					if strings.Contains(markup, avoid) {
						t.Errorf("dormant menu behavior leaked %s", avoid)
					}
				}
			}
			d.Menus[0].Items[1].Label = "Renamed library in its menu"
			fixed = d.ForWrite()
			s.Design = &fixed
			updated := compiledPage(t, target, compile(t, target, s), s.Slug)
			if !strings.Contains(updated, "Renamed library in its menu") || strings.Contains(updated, "Published library") {
				t.Fatal("menu projection is no longer read-through")
			}
		})
	}
}
