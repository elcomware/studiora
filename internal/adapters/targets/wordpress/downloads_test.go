package wordpress

import (
	"slices"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestDownloadButtonStaysNativeAndSavesItsFile(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Status = design.PagePublished
	save := design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Get the guide", "download": "guide.pdf", "style": "outline"}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, save,
		design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Read the map", "download": "map.png", "downloadOpen": "true"}},
		design.Node{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["guide.pdf"]`,
			"downloadLabels": `{"guide.pdf":"The guide"}`, "downloadSize": "hide", "downloadDate": "hide"}})
	save.Props = map[string]string{"text": "In the footer", "download": "guide.pdf"}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, save)
	doc := d.ForWrite()
	src := ports.Source{Design: &doc, Name: "Demo", Slug: "demo", Kind: project.KindSite,
		DownloadMetadata: map[string]ports.MediaInfo{"guide.pdf": {Size: 10}, "map.png": {Size: 12}}}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	var all strings.Builder
	for _, b := range bundles {
		for _, data := range b.Files {
			all.Write(data)
		}
	}
	for _, want := range []string{
		`<!-- wp:button {"className":"studiora-download is-style-outline"} -->`,
		`<div class="wp-block-button studiora-download is-style-outline"><a class="wp-block-button__link wp-element-button" href="` + portableOrigin + `/media/download-guide.pdf">Get the guide</a></div>`,
		`href="` + portableOrigin + `/media/download-map.png" target="_blank" rel="noopener">Read the map</a>`,
		`<li class="is-document"><a href="` + portableOrigin + `/media/download-guide.pdf" download="guide.pdf">The guide</a></li>`,
		"render_block_core/button",
	} {
		if !strings.Contains(all.String(), want) {
			t.Errorf("WordPress output lacks %s", want)
		}
	}
	if strings.Contains(all.String(), "In the footer") {
		t.Error("a footer cannot carry an imported file, so its button must be left out")
	}
	codes := []string{}
	for _, issue := range (Target{}).Compatibility(src) {
		codes = append(codes, issue.Code)
	}
	for _, want := range []string{"download-button-theme-runtime", "download-button-published-content-only"} {
		if !slices.Contains(codes, want) {
			t.Errorf("compatibility does not report %s", want)
		}
	}
}
