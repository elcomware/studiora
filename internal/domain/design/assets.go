package design

import (
	"regexp"
	"sort"
	"strings"
)

// AssetPrefix starts every reference to a file in design/assets.
const AssetPrefix = "assets/"

var panelImageRef = regexp.MustCompile(`^assets/[a-z0-9][a-z0-9._-]*\.(png|jpg|jpeg|webp|gif|avif)$`)

// MenuPanelImage recognises only named local raster assets, no URLs or SVGs.
func MenuPanelImage(ref string) bool {
	return panelImageRef.MatchString(ref) && !strings.Contains(ref, "..")
}

var fontSourceName = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]*\.woff2$`)

// FontSourceName recognises a local font asset without a path component.
func FontSourceName(ref string) (string, bool) {
	name, ok := strings.CutPrefix(ref, AssetPrefix)
	return name, ok && fontSourceName.MatchString(name) && !strings.Contains(name, "..")
}

// AssetUses counts the references to a design asset ("logo.png") in node
// props (any device), navigation artwork, style tokens and the website settings (favicon and
// theme thumbnail and sharing images), so a file in use is never deleted.
func (d Document) AssetUses(name string) int {
	n := 0
	d.visitAssetReferences(func(ref string) {
		if ref == AssetPrefix+name {
			n++
		}
	})
	return n
}

// AssetUseCounts indexes all asset use in one walk for the media catalogue.
func (d Document) AssetUseCounts() map[string]int {
	counts := make(map[string]int)
	d.visitAssetReferences(func(ref string) {
		if name, ok := strings.CutPrefix(ref, AssetPrefix); ok && name != "" {
			counts[name]++
		}
	})
	return counts
}

func (d Document) visitAssetReferences(visit func(string)) {
	props := func(values map[string]string) {
		for _, value := range values {
			visit(value)
		}
	}
	var walk func([]Node)
	walk = func(nodes []Node) {
		for _, node := range nodes {
			props(node.Props)
			walk(node.Children)
		}
	}
	for _, p := range d.Pages {
		walk(p.Nodes)
		if p.SEO != nil {
			visit(p.SEO.ShareImage)
		}
	}
	for _, p := range d.Parts {
		walk(p.Nodes)
	}
	for _, t := range d.Templates {
		walk(t.Nodes)
	}
	if d.Site != nil {
		visit(d.Site.Icon)
		visit(d.Site.Thumbnail)
		if d.Site.SEO != nil {
			visit(d.Site.SEO.ShareImage)
		}
	}
	var walkMenu func([]MenuItem)
	walkMenu = func(items []MenuItem) {
		for _, item := range items {
			if LocalIcon(item.Icon) {
				visit(item.Icon)
			}
			visit(item.PanelImage)
			walkMenu(item.Items)
		}
	}
	for _, menu := range d.Menus {
		walkMenu(menu.Items)
	}
	for _, font := range d.Tokens.Fonts {
		visit(font.Source)
	}
	props(d.Tokens.Body)
	for _, element := range d.Tokens.Elements {
		props(element)
	}
}

// NodeAssets lists the design assets ("logo.png") a node and its children
// refer to, sorted and without repeats, so they can travel with the node.
func NodeAssets(n Node) []string {
	seen := map[string]bool{}
	var walk func(Node)
	walk = func(x Node) {
		for _, v := range x.Props {
			if name, ok := strings.CutPrefix(v, AssetPrefix); ok && name != "" {
				seen[name] = true
			}
		}
		for _, c := range x.Children {
			walk(c)
		}
	}
	walk(n)
	out := make([]string, 0, len(seen))
	for name := range seen {
		out = append(out, name)
	}
	sort.Strings(out)
	return out
}

// RenameAssets returns a copy of n whose asset references follow names
// (old name → new name). n itself is not changed.
func RenameAssets(n Node, names map[string]string) Node {
	out := Node{Type: n.Type}
	if n.Props != nil {
		out.Props = make(map[string]string, len(n.Props))
		for k, v := range n.Props {
			if name, ok := strings.CutPrefix(v, AssetPrefix); ok {
				if to, ok := names[name]; ok {
					v = AssetPrefix + to
				}
			}
			out.Props[k] = v
		}
	}
	for _, c := range n.Children {
		out.Children = append(out.Children, RenameAssets(c, names))
	}
	return out
}
