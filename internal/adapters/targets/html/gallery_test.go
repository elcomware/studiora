package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestGalleryExportKeepsCaptionAndNativeLinkAndNeverScriptsPreview(t *testing.T) {
	doc := loadStarter(t, "simple")
	page := &doc.Pages[0]
	page.Nodes = append(page.Nodes, design.Node{
		Type: design.NodeGroup, Props: map[string]string{"sectionCategory": "gallery", "sectionFrame": "stack", "galleryLayout": "filmstrip"},
		Children: []design.Node{{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{
			{Type: design.NodeImage, Props: map[string]string{"src": "assets/harbour.png", "alt": "Harbour", "caption": "A walk <along> the harbour", "galleryCrop": "square"}},
			{Type: design.NodeParagraph, Props: map[string]string{"text": "Keep this paragraph"}},
		}}},
	})
	src := ports.Source{Design: doc, Assets: map[string][]byte{"harbour.png": []byte("photo")}}
	bundle := compile(t, src)
	got := string(bundle.Files["site/index.html"])
	for _, want := range []string{`data-gallery-layout="filmstrip"`, `data-gallery-crop="square"`, `href="assets/harbour.png"`, `A walk &lt;along&gt; the harbour`, "Keep this paragraph", `src="studiora-gallery.js"`} {
		if !strings.Contains(got, want) {
			t.Errorf("published HTML missing %q", want)
		}
	}
	if len(bundle.Files["site/studiora-gallery.js"]) == 0 {
		t.Error("missing the viewer script")
	}
	src.Preview = true
	preview := compile(t, src)
	if len(preview.Files["site/studiora-gallery.js"]) > 0 || strings.Contains(string(preview.Files["site/index.html"]), "studiora-gallery.js") {
		t.Fatal("canvas must never load the viewer script")
	}
	if !strings.Contains(string(preview.Files["site/index.html"]), `data-gallery-layout="filmstrip"`) {
		t.Fatal("canvas needs the gallery layout without its viewer script")
	}
}

func TestGalleryColumnsAreAnUpperLimitOnTheTrack(t *testing.T) {
	doc := loadStarter(t, "simple")
	gallery := design.Node{Type: design.NodeGroup, Props: map[string]string{"sectionCategory": "gallery", "sectionFrame": "stack", "galleryLayout": "grid", "galleryColumns": "4"},
		Children: []design.Node{{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{
			{Type: design.NodeImage, Props: map[string]string{"src": "assets/harbour.png", "alt": "Harbour"}},
		}}}}
	doc.Schema = design.AuthoringControlsSchemaVersion
	doc.Pages[0].Nodes = []design.Node{gallery}
	files := compile(t, ports.Source{Design: doc, Assets: map[string][]byte{"harbour.png": []byte("photo")}}).Files
	if got := string(files["site/index.html"]); !strings.Contains(got, `<div class="gallery-track" style="--gallery-columns:4">`) {
		t.Errorf("the track does not carry its columns:\n%s", got)
	}
	if !strings.Contains(string(files["site/studiora.css"]), `.gallery-track[style*="--gallery-columns"]`) {
		t.Error("the stylesheet ignores the chosen columns")
	}
}
