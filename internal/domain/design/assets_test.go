package design

import "testing"

func TestAssetUses(t *testing.T) {
	d := load(t, "simple")
	if n := d.AssetUses("logo.png"); n != 0 {
		t.Fatalf("starter uses logo.png %d times", n)
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		Node{Type: NodeImage, Props: map[string]string{"src": "assets/logo.png"}},
		Node{Type: NodeGroup, Children: []Node{{Type: NodeImage, Props: map[string]string{"src": "assets/logo.png", "backgroundImage@tablet": "assets/logo.png"}}}},
	)
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, Node{Type: NodeImage, Props: map[string]string{"src": "assets/logo.png.bak"}})
	d.Tokens.Body = map[string]string{"backgroundImage": "assets/logo.png"}
	d.Tokens.Elements = map[string]map[string]string{"button": {"backgroundImage": "assets/other.png"}}
	if n := d.AssetUses("logo.png"); n != 4 {
		t.Fatalf("AssetUses = %d, want 4 (two src, one per-device background, the body)", n)
	}
	if n := d.AssetUses("other.png"); n != 1 {
		t.Fatalf("AssetUses(other) = %d, want 1", n)
	}
}
