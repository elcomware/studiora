package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestDownloadButtonAndListWords(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Get the guide", "download": "guide.pdf"}},
		design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Read the map", "download": "map.png", "downloadOpen": "true"}},
		design.Node{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["guide.pdf"]`,
			"downloadLabels": `{"guide.pdf":"The <2027> guide"}`, "downloadSize": "hide", "downloadDate": "hide"}})
	doc := d.ForWrite()
	if errs := doc.Validate(); errs != nil {
		t.Fatal(errs)
	}
	src := ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite,
		DownloadMetadata: map[string]ports.MediaInfo{"guide.pdf": {Size: 1234}, "map.png": {Size: 9}}}
	got, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	page := string(got[0].Files["proof/index.html"])
	for _, want := range []string{
		`href="downloads/guide.pdf" download>Get the guide</a>`,
		`href="downloads/map.png" target="_blank" rel="noopener">Read the map</a>`,
		`<a href="downloads/guide.pdf" download>The &lt;2027&gt; guide</a></li>`,
	} {
		if !strings.Contains(page, want) {
			t.Errorf("published page lacks %s", want)
		}
	}
	if len(got[0].Media) != 2 {
		t.Errorf("shipped %d files, want 2", len(got[0].Media))
	}

	src.Preview = true
	preview, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if page := string(preview[0].Files["proof/index.html"]); strings.Contains(page, "downloads/guide.pdf") || !strings.Contains(page, "Get the guide") {
		t.Error("the canvas should show the button without its file")
	}

	src.Preview, src.DownloadMetadata = false, nil
	if _, err := (Target{}).Compile(src); err == nil || !strings.Contains(err.Error(), "guide.pdf") {
		t.Errorf("a missing file must stop the export, got %v", err)
	}
}
