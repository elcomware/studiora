package html

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/adapters/targets/photoviewer"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestPhotoViewerAndFilterButtonsShipOnlyWhereUsed(t *testing.T) {
	d := loadStarter(t, "simple")
	plain, err := (Target{}).Compile(ports.Source{Design: d, Slug: "proof", Kind: project.KindSite})
	if err != nil {
		t.Fatal(err)
	}
	if len(plain[0].Files["proof/"+photoviewer.Script]) > 0 || strings.Contains(string(plain[0].Files["proof/"+Stylesheet]), "studiora-viewer") {
		t.Fatal("an ordinary export gained the photo viewer")
	}
	button := design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Everything", "filterShow": design.FilterEverything}}
	count := design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "1 photo", "filterCount": "true"}}
	group := design.Node{Type: design.NodeGroup, Props: map[string]string{"filterCards": "true", "photoViewer": "wide", "viewerColor": "contrast"},
		Children: []design.Node{{Type: design.NodeImage, Props: map[string]string{"src": "assets/a.jpg", "filterLabels": "Rooms"}}, {Type: design.NodeImage, Props: map[string]string{"src": "assets/b.jpg", "filterLabels": "Garden"}}}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, button, count, group)
	doc := d.ForWrite()
	for _, preview := range []bool{true, false} {
		got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite, Preview: preview})
		if err != nil {
			t.Fatal(err)
		}
		files := got[0].Files
		page := string(files["proof/index.html"])
		for _, class := range []string{photoviewer.Class(group), cardfilter.Class(button), cardfilter.Class(count)} {
			if !strings.Contains(page, class) {
				t.Errorf("preview %v misses %q", preview, class)
			}
		}
		for _, script := range []string{photoviewer.Script, cardfilter.Script} {
			if live := strings.Contains(page, script) && len(files["proof/"+script]) > 0; live == preview {
				t.Errorf("preview %v: %s is live: %v", preview, script, live)
			}
		}
		if strings.Contains(page, "studiora-filter-buttons") {
			t.Error("the author's buttons stand in for the drawn ones")
		}
		if !strings.Contains(string(files["proof/"+Stylesheet]), "--viewer-color: var(--color-contrast)") {
			t.Error("the viewer's colour is missing")
		}
	}
}
