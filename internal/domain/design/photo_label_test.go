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
