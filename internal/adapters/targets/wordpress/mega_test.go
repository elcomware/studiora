package wordpress

import (
	"strings"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"testing"
)

func TestMegaPanelUsesViewportInsetsBelowItsTrigger(t *testing.T) {
	var css strings.Builder
	writeMegaCSS(&css)
	got := css.String()
	for _, want := range []string{
		".studiora-mega-menu > .wp-block-navigation__container",
		".wp-block-navigation__responsive-container:not(.is-menu-open)",
		".has-child { display: block; }",
		"display: inline-flex; vertical-align: middle",
		"position: fixed; inset-block: auto;",
		"inset-inline: max(1rem, calc((100% - 34rem) / 2))",
		":is(:hover, :focus-within, :has(> .wp-block-navigation-submenu__toggle[aria-expanded=\"true\"]))",
		"width: auto; min-width: 0; max-block-size: 65dvh; overflow: auto",
	} {
		if !strings.Contains(got, want) {
			t.Errorf("mega menu CSS lacks %q", want)
		}
	}
}

func TestNativeNavigationPreservesLinksWhenArtworkIsOmitted(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	src.Design.Menus[0].Items = []design.MenuItem{
		{Label: "Services", URL: "/services/", PanelImage: "assets/menu-card.webp", Items: []design.MenuItem{
			{Label: "Design", URL: "/design/", Icon: "assets/icon-design.svg"},
		}},
	}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	content := string(bundles[1].Files["acme-content/content.xml"])
	for _, want := range []string{`wp:navigation-submenu`, `wp:navigation-link`, `Services`, `/design/`} {
		if !strings.Contains(content, want) {
			t.Errorf("missing native WXR menu syntax/link %q", want)
		}
	}
	if strings.Contains(content, "menu-card.webp") || strings.Contains(content, "icon-design.svg") {
		t.Fatal("decorative extras should not be inserted into native WP links")
	}
	if notice := menuArtworkIssues(src.Design); len(notice) != 1 || !strings.Contains(notice[0].Message, "editable links") {
		t.Fatalf("missing native fallback notice: %+v", notice)
	}
}
