package html

import (
	"strings"
	"testing"

	"studiora/internal/ports"
	"studiora/tests/fidelity/fixtures/imagetext"
)

func TestImageTextLayoutMarkupAndStyles(t *testing.T) {
	for _, mode := range []string{"left", "right", "top", "bottom", "behind", "overlap", "wrap"} {
		d := loadStarter(t, "simple")
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, imagetext.Group(mode))
		out := compile(t, ports.Source{Design: d})
		index := string(out.Files[out.Root+"/index.html"])
		css := string(out.Files[out.Root+"/studiora.css"])
		for _, part := range []string{"image-text-" + mode, "image-text-share-59", "studiora-image-text-media", "studiora-image-text-copy",
			"An existing image", "An existing caption", "An existing heading", "https://example.com/about"} {
			if !strings.Contains(index, part) {
				t.Errorf("%s: missing %q in HTML", mode, part)
			}
		}
		if !strings.Contains(css, "--studiora-image-share:59%") || !strings.Contains(css, ".image-text-"+mode) {
			t.Errorf("%s: media share or layout missing in CSS", mode)
		}
		if strings.Index(index, "An existing image") >= strings.Index(index, "An existing heading") {
			t.Errorf("%s: visual arrangement changed reading order", mode)
		}
	}
}

func TestBehindImageControlsCompileWithSourceOrder(t *testing.T) {
	d := loadStarter(t, "simple")
	behind := imagetext.Behind()
	behind.Props["imageTextTreatment"] = "plain"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, behind)
	out := compile(t, ports.Source{Design: d})
	index := string(out.Files[out.Root+"/index.html"])
	css := string(out.Files[out.Root+"/studiora.css"])
	for _, class := range []string{"image-text-opacity-85", "image-text-side-end", "image-text-focal-top-right", "image-text-treatment-plain"} {
		if !strings.Contains(index, class) || !strings.Contains(css, "."+class) {
			t.Errorf("author's behind-image choice %s missing from static composition", class)
		}
	}
	if img, copy := strings.Index(index, "An existing image"), strings.Index(index, "An existing heading"); img < 0 || copy < 0 || img >= copy {
		t.Fatal("static behind-image content is missing or reordered")
	}
}

func TestImageTextSequenceStaysInTheEditor(t *testing.T) {
	d := loadStarter(t, "simple")
	const token = "abababababababababababababababab"
	for _, side := range []string{"left", "right"} {
		n := imagetext.Group(side)
		n.Props["imageTextSequence"] = token
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, n)
	}
	compiled := compile(t, ports.Source{Design: d})
	markup := string(compiled.Files[compiled.Root+"/index.html"])
	if strings.Contains(markup, token) || strings.Contains(markup, "imageTextSequence") {
		t.Fatal("export leaked editor-only run metadata")
	}
	for _, part := range []string{"image-text-left", "image-text-right", "<section", "An existing heading", "https://example.com/about"} {
		if !strings.Contains(markup, part) {
			t.Errorf("export missing %q", part)
		}
	}
}
