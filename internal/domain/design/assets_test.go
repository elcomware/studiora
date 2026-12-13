package design

import (
	"slices"
	"testing"
)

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
	// The website settings (S5) use files too: the favicon and thumbnail.
	d.Site = &Site{Icon: "assets/favicon.ico", Thumbnail: "assets/logo.png"}
	if n := d.AssetUses("favicon.ico"); n != 1 {
		t.Fatalf("AssetUses(favicon) = %d, want 1", n)
	}
	if n := d.AssetUses("logo.png"); n != 5 {
		t.Fatalf("AssetUses(logo) with the thumbnail = %d, want 5", n)
	}
}

func TestNodeAssetsAndRename(t *testing.T) {
	n := Node{Type: "group", Props: map[string]string{"backgroundImage": "assets/bg.png"}, Children: []Node{
		{Type: "image", Props: map[string]string{"src": "assets/a.png", "src@phone": "assets/bg.png", "alt": "A cake"}},
		{Type: "image", Props: map[string]string{"src": "https://example.com/x.png"}},
	}}
	if got := NodeAssets(n); !slices.Equal(got, []string{"a.png", "bg.png"}) {
		t.Fatalf("assets = %v", got)
	}
	r := RenameAssets(n, map[string]string{"bg.png": "bg-2.png"})
	if r.Props["backgroundImage"] != "assets/bg-2.png" || r.Children[0].Props["src@phone"] != "assets/bg-2.png" || r.Children[0].Props["src"] != "assets/a.png" {
		t.Fatalf("renamed = %+v", r)
	}
	if n.Props["backgroundImage"] != "assets/bg.png" || n.Children[0].Props["src@phone"] != "assets/bg.png" {
		t.Fatal("RenameAssets changed its input")
	}
}
