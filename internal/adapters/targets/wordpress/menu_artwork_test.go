package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestWordPressMenuArtworkRemainsDecorativeOnNativeBlocks(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	src.Assets = map[string][]byte{"menu-card.webp": {1}, "icon-design.svg": {2}, "nested.webp": {3}}
	src.Design.Menus[0].Items = []design.MenuItem{
		{Label: "Services", URL: "/services/", Icon: "star", PanelImage: "assets/menu-card.webp", Items: []design.MenuItem{
			{Label: "Design", URL: "/design/", Icon: "assets/icon-design.svg", PanelImage: "assets/nested.webp", Items: []design.MenuItem{
				{Label: "Portfolio", URL: "/portfolio/"},
			}},
			{Label: "Contact", URL: "/contact/", Icon: "assets/icon-missing.svg"},
		}},
	}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	header := string(bundles[0].Files["acme/parts/header.html"])
	content := string(bundles[1].Files["acme-content/content.xml"])
	for name, markup := range map[string]string{"header": header, "WXR": content} {
		for _, want := range []string{"wp:navigation-submenu", "wp:navigation-link", "Services", "/design/", "studiora-menu-icon-", "studiora-menu-panel-"} {
			if !strings.Contains(markup, want) {
				t.Errorf("%s missing %q", name, want)
			}
		}
		for _, forbidden := range []string{"<svg", "<img", "data:image/svg", "assets/menu-card.webp"} {
			if strings.Contains(markup, forbidden) {
				t.Errorf("%s adds raw artwork to native navigation: %q", name, forbidden)
			}
		}
	}
	css := string(bundles[0].Files["acme/studiora-assets.css"])
	for _, want := range []string{"data:image/svg+xml,", "assets/icon-design.svg", "assets/menu-card.webp", ".studiora-mega-menu", "wp-block-navigation-item__content::before", "wp-block-navigation__submenu-container::after"} {
		if !strings.Contains(css, want) {
			t.Errorf("theme CSS missing %q", want)
		}
	}
	for _, prohibited := range []string{"nested.webp", "icon-missing.svg"} {
		if strings.Contains(css, prohibited) {
			t.Errorf("unsupported decoration got a visitor URL: %q", prohibited)
		}
	}
	if _, ok := bundles[0].Files["acme/assets/menu-card.webp"]; !ok {
		t.Error("panel art not bundled with theme")
	}
	var misses int
	for _, issue := range (Target{}).Compatibility(src) {
		if strings.Contains(issue.Message, "only shown in the canvas") {
			t.Errorf("obsolete unsupported decoration warning: %+v", issue)
		}
		if strings.Contains(issue.Message, "icon-missing.svg") {
			misses++
		}
	}
	if misses != 1 {
		t.Errorf("expected one missing local icon issue, got %d", misses)
	}
}
