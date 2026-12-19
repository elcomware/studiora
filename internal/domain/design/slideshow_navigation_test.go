package design

import "testing"

func TestSlideshowNavigationPreferencesProtectOnlyActiveDesigns(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = []Node{
		{Type: NodeGroup, Props: map[string]string{"texture": "grid", "textureOpacity": "36"}},
		{Type: NodeImage, Props: map[string]string{"src": "https://example.com/founder.png",
			"caption": "Founder", "captionPlacement": "overlay", "captionFixedBackground": "#173d54"}},
		{Type: NodeSlideshow, Props: map[string]string{"arrowPlacement": "bottom-end", "arrowAppearance": "arrow", "indicatorStyle": "numbers"}, Children: []Node{{Type: NodeSlide}}},
	}
	if d.Validate() == nil {
		t.Fatal("an older document must not accept authored slideshow properties without a schema upgrade")
	}
	saved := d.ForWrite()
	if saved.Schema != 25 || saved.Validate() != nil || saved.PublishedDesign().Schema != 25 {
		t.Fatalf("authored controls not protected: schema %d, published %d, error %v", saved.Schema, saved.PublishedDesign().Schema, saved.Validate())
	}
	for _, k := range []string{"arrowPlacement", "arrowAppearance", "indicatorStyle"} {
		p := saved.Pages[0].Nodes[2].Props
		value := p[k]
		p[k] = "unknown <value>"
		if err := saved.Validate(); err == nil {
			t.Fatal("accepted unknown setting:", k)
		}
		p[k] = value
	}
	saved.Pages[0].Nodes[2].Props = map[string]string{"arrows": "hide", "dots": "hide"}
	if saved.ForWrite().Schema != 25 || saved.PublishedDesign().Schema != PhotoLabelBackgroundSchemaVersion {
		t.Fatal("removing new choices must keep protection on source, not on exports")
	}
}
