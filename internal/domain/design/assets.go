package design

import (
	"regexp"
	"sort"
	"strings"
)

// AssetPrefix starts every reference to a file in design/assets.
const AssetPrefix = "assets/"

var fontSourceName = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]*\.woff2$`)

// FontSourceName recognises a local font asset without a path component.
func FontSourceName(ref string) (string, bool) {
	name, ok := strings.CutPrefix(ref, AssetPrefix)
	return name, ok && fontSourceName.MatchString(name) && !strings.Contains(name, "..")
}

// AssetUses counts the references to a design asset ("logo.png") in node
// props (any device), style tokens and the website settings (favicon and
// theme thumbnail and sharing images), so a file in use is never deleted.
func (d Document) AssetUses(name string) int {
	ref := AssetPrefix + name
	n := 0
	count := func(props map[string]string) {
		for _, v := range props {
			if v == ref {
				n++
			}
		}
	}
	var walk func([]Node)
	walk = func(nodes []Node) {
		for _, x := range nodes {
			count(x.Props)
			walk(x.Children)
		}
	}
	for _, p := range d.Pages {
		walk(p.Nodes)
		if p.SEO != nil && p.SEO.ShareImage == ref {
			n++
		}
	}
	for _, p := range d.Parts {
		walk(p.Nodes)
	}
	for _, t := range d.Templates {
		walk(t.Nodes)
	}
	if d.Site != nil {
		count(map[string]string{"icon": d.Site.Icon, "thumbnail": d.Site.Thumbnail})
		if d.Site.SEO != nil && d.Site.SEO.ShareImage == ref {
			n++
		}
	}
	for _, f := range d.Tokens.Fonts {
		if f.Source == ref {
			n++
		}
	}
	count(d.Tokens.Body)
	for _, el := range d.Tokens.Elements {
		count(el)
	}
	return n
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
