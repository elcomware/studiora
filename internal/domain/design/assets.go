package design

// AssetPrefix starts every reference to a file in design/assets.
const AssetPrefix = "assets/"

// AssetUses counts the references to a design asset ("logo.png") in node
// props (any device) and style tokens, so a file in use is never deleted.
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
	}
	for _, p := range d.Parts {
		walk(p.Nodes)
	}
	for _, t := range d.Templates {
		walk(t.Nodes)
	}
	count(d.Tokens.Body)
	for _, el := range d.Tokens.Elements {
		count(el)
	}
	return n
}
