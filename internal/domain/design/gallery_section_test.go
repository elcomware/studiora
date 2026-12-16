package design

import (
	"encoding/json"
	"fmt"
	"testing"
)

func TestGallerySectionPreservesNativePhotos(t *testing.T) {
	d := load(t, "simple")
	photos := make([]Node, 30)
	for i := range photos {
		photos[i] = Node{Type: NodeImage, Props: map[string]string{
			"src": fmt.Sprintf("assets/gallery-%02d.png", i), "alt": fmt.Sprintf("Photo %02d", i),
			"caption": fmt.Sprintf("Caption %02d", i), "galleryCrop": "square",
		}}
	}
	i := len(d.Pages[0].Nodes)
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{
		Type: NodeGroup, Props: map[string]string{"tag": "section", "sectionCategory": "gallery", "sectionFrame": "stack", "galleryLayout": "grid"},
		Children: []Node{{Type: NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: photos}},
	})
	gallery := &d.Pages[0].Nodes[i]
	for _, mode := range []string{"grid", "masonry", "mosaic", "slider", "filmstrip"} {
		gallery.Props["galleryLayout"] = mode
		if err := d.Validate(); err != nil {
			t.Fatalf("%s gallery with thirty native images: %v", mode, err)
		}
	}
	// The order lives on the actual image nodes, not an independent list.
	photos[0], photos[29] = photos[29], photos[0]
	encoded, err := json.Marshal(d)
	if err != nil {
		t.Fatal(err)
	}
	var reopened Document
	if err := json.Unmarshal(encoded, &reopened); err != nil {
		t.Fatal(err)
	}
	kept := reopened.Pages[0].Nodes[i].Children[0].Children
	if len(kept) != 30 || kept[0].Prop("src") != "assets/gallery-29.png" ||
		kept[0].Prop("alt") != "Photo 29" || kept[0].Prop("caption") != "Caption 29" || kept[0].Prop("galleryCrop") != "square" {
		t.Fatalf("reopen lost authored photo or order: %v", kept)
	}

	gallery.Props["galleryLayout"] = "fake-masonry"
	if err := d.Validate(); err == nil {
		t.Fatal("accepted a layout that the renderer does not implement")
	}
	gallery.Props["galleryLayout"] = "grid"
	photos[0].Props["galleryCrop"] = "free-form-css"
	if err := d.Validate(); err == nil {
		t.Fatal("accepted crop outside the supported values")
	}
	delete(photos[0].Props, "galleryCrop")
	gallery.Props["sectionCategory"] = "pricing"
	if err := d.Validate(); err == nil {
		t.Fatal("accepted gallery layout on an unrelated section")
	}
	gallery.Props["sectionCategory"] = "gallery"
	delete(gallery.Props, "galleryLayout")
	for _, p := range photos {
		delete(p.Props, "galleryCrop")
	}
	if err := d.Validate(); err != nil {
		t.Fatalf("legacy gallery without new properties must still work: %v", err)
	}
}
