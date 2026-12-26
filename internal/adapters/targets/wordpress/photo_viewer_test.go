package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/adapters/targets/photoviewer"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestPhotoViewerTravelsOnNativeBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	button := design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Rooms", "filterShow": "Rooms"}}
	photo := design.Node{Type: design.NodeImage, Props: map[string]string{"src": "https://example.org/a.jpg", "alt": "Room"}}
	group := design.Node{Type: design.NodeGroup, Props: map[string]string{"photoViewer": "toolbar", "viewerOriginal": "true"}, Children: []design.Node{photo}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, button, group)
	doc := d.ForWrite()
	w := &blockWriter{doc: &doc}
	w.node(button)
	w.node(group)
	for _, class := range []string{photoviewer.Class(group), cardfilter.Class(button)} {
		if strings.Count(w.b.String(), class) != 2 {
			t.Errorf("block and markup must both carry %q: %s", class, w.b.String())
		}
	}
	got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite})
	if err != nil {
		t.Fatal(err)
	}
	files := got[0].Files
	if len(files["proof/"+photoviewer.Script]) == 0 || !strings.Contains(string(files["proof/functions.php"]), photoviewer.Script) ||
		!strings.Contains(string(files["proof/theme.json"]), "studiora-viewer-dialog") {
		t.Error("the theme misses the viewer's script or styles")
	}
}

func TestGallerySectionUsesItsChosenViewer(t *testing.T) {
	photos := []design.Node{{Type: design.NodeImage}, {Type: design.NodeImage}}
	for _, viewer := range []bool{false, true} {
		w := &blockWriter{}
		w.nativeGallery(photos, []string{"https://example.org/a.jpg", "https://example.org/b.jpg"}, "", viewer)
		if core := strings.Contains(w.b.String(), `"lightbox":{"enabled":true}`); core == viewer {
			t.Errorf("viewer %v, core lightbox %v", viewer, core)
		}
	}
}
