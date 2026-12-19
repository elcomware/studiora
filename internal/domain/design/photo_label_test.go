package design

import "testing"

func TestPhotoLabelKeepsItsPreferenceAlongsidePrivateDivider(t *testing.T) {
	d := linkedDocumentFixture(t, `{"dividerStyles":[{"id":"linked-alpha","name":"Private label unrelated to photo","style":"dashed","thickness":"3px","fixedColor":"#2c3c76"}]}`, sharedDividerFixture("owned-anchor", "linked-alpha"))
	page := &d.Pages[0]
	page.Nodes = append(page.Nodes, Node{Type: NodeImage, Props: map[string]string{
		"src": "https://example.com/portrait.png", "caption": "Founder", "captionPlacement": "overlay", "captionTone": "blue",
	}})
	saved := d.ForWrite()
	if saved.Schema != PhotoLabelSchemaVersion || saved.Validate() != nil {
		t.Fatalf("photo preference must be protected alongside the private divider: schema %d, %v", saved.Schema, saved.Validate())
	}
	pub := saved.PublishedDesign()
	if pub.Schema != PhotoLabelSchemaVersion || pub.Validate() != nil || len(pub.DividerStyles) != 0 || !pub.UsesPhotoLabels() {
		t.Fatalf("publish must retain the photo but not the divider catalogue: schema %d, %v", pub.Schema, pub.Validate())
	}
	saved.Pages[0].Nodes = saved.Pages[0].Nodes[:len(saved.Pages[0].Nodes)-1]
	if saved.ForWrite().Schema != PhotoLabelSchemaVersion || saved.PublishedDesign().Schema != FixedDividerColorSchemaVersion {
		t.Fatal("removing the last label must keep the saved protection without affecting the public divider")
	}
}

func TestPhotoLabelExactBackgroundProtectsSourceAndRejectsInvalidValues(t *testing.T) {
	d := load(t, "simple")
	n := Node{Type: NodeImage, Props: map[string]string{"src": "https://example.com/founder.png",
		"caption": "Founder", "captionPlacement": "overlay", "captionFixedBackground": "#173d54"}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, n)
	upgraded := d.ForWrite()
	if upgraded.Schema != 24 || upgraded.Validate() != nil {
		t.Fatalf("exact photo label background is not protected: schema %d, %v", upgraded.Schema, upgraded.Validate())
	}
	if got := upgraded.PublishedDesign().Schema; got != 24 {
		t.Fatalf("the active export lost its exact caption setting: schema %d", got)
	}
	d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1].Props["captionFixedBackground"] = "red;display:none"
	if d.ForWrite().Validate() == nil {
		t.Fatal("non-hex label background accepted")
	}
	n.Props["captionFixedBackground"] = "#173d54"
	d.Pages[0].Nodes = []Node{
		{Type: NodeGroup, Props: map[string]string{"texture": "grid", "textureOpacity": "36"}},
		n,
	}
	exact := d.ForWrite()
	if exact.Schema != PhotoLabelBackgroundSchemaVersion || exact.Validate() != nil {
		t.Fatalf("a preceding pattern stopped schema discovery: schema %d, %v", exact.Schema, exact.Validate())
	}
	delete(exact.Pages[0].Nodes[1].Props, "captionFixedBackground")
	if exact.ForWrite().Schema != PhotoLabelBackgroundSchemaVersion || exact.PublishedDesign().Schema != TextureOpacitySchemaVersion {
		t.Fatal("the source should remain protected while export follows the remaining active features")
	}
}
