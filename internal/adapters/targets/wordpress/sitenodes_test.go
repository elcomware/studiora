package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestSiteNodesCompileToCoreBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Meta.Description = "Bread & cakes"
	d.Parts[0].Sticky = true
	d.Parts[0].Nodes = append(d.Parts[0].Nodes,
		design.Node{Type: design.NodeSiteLogo, Props: map[string]string{"src": "https://example.com/logo.png", "width": "120px"}},
		design.Node{Type: design.NodeSiteTagline, Props: map[string]string{"align": "center"}},
		design.Node{Type: design.NodeSocialLinks, Props: map[string]string{"size": "large", "justify": "end"}, Children: []design.Node{
			{Type: design.NodeSocialLink, Props: map[string]string{"service": "instagram", "url": "https://instagram.com/bakery"}},
		}},
		design.Node{Type: design.NodeCopyright, Props: map[string]string{"from": "2019"}},
	)
	var menu *design.Node
	for i := range d.Parts[0].Nodes {
		var find func(*design.Node)
		find = func(n *design.Node) {
			if n.Type == design.NodeMenu && menu == nil {
				menu = n
			}
			for j := range n.Children {
				find(&n.Children[j])
			}
		}
		find(&d.Parts[0].Nodes[i])
	}
	menu.Props["orientation"], menu.Props["overlay"], menu.Props["submenu"] = "vertical", "always", "click"

	d.Meta.Name = "Bakery"
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Name: "Bakery project", Slug: "my-site", Design: d, Year: 2026})
	if err != nil {
		t.Fatal(err)
	}
	files := bundles[0].Files
	part := string(files["my-site/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	for _, want := range []string{
		`<!-- wp:image {"className":"site-logo","linkDestination":"custom","width":"120px"} --><figure class="wp-block-image site-logo is-resized"><a href="/"><img src="https://example.com/logo.png" alt="Bakery" style="width:120px"/></a></figure>`,
		`<p class="has-text-align-center site-tagline">Bread &amp; cakes</p>`,
		`<!-- wp:social-link {"label":"Instagram","service":"instagram","url":"https://instagram.com/bakery"} /-->`,
		`"justifyContent":"right"`, `<ul class="wp-block-social-links has-large-icon-size is-style-logos-only">`,
		`<p class="copyright">© 2019–2026 Bakery</p>`,
		`"openSubmenusOnClick":true`, `"overlayMenu":"always"`, `"orientation":"vertical"`,
	} {
		if !strings.Contains(part, want) {
			t.Errorf("part lacks %q\n%s", want, part)
		}
	}
	tpl := string(files["my-site/templates/index.html"])
	checkBlocks(t, "index", tpl)
	if !strings.Contains(tpl, `"position":{"top":"0px","type":"sticky"}`) {
		t.Errorf("a sticky header part must sit in a sticky group:\n%s", tpl)
	}
}
