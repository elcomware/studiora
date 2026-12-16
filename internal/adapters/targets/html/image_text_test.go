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
