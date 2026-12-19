package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestPhotoLabelKeepsCaptionOnImage(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeImage, Props: map[string]string{
		"src": "https://example.com/founder.png", "alt": "Founder portrait", "caption": "Founder & director",
		"captionPlacement": "overlay", "captionTone": "blue", "width": "50%",
	}})
	upgraded := d.ForWrite()
	if upgraded.Schema != 20 || upgraded.Validate() != nil {
		t.Fatalf("expected protected valid photo label: schema %d, %v", upgraded.Schema, upgraded.Validate())
	}
	out := compile(t, ports.Source{Design: &upgraded})
	markup := string(out.Files[out.Root+"/index.html"])
	for _, want := range []string{"studiora-photo-label", "photo-label-blue", "style=\"width:50%\"", "Founder portrait", "<figcaption>Founder &amp; director</figcaption>"} {
		if !strings.Contains(markup, want) {
			t.Errorf("missing %q in HTML", want)
		}
	}
	css := string(out.Files[out.Root+"/studiora.css"])
	if !strings.Contains(css, "photo-label-blue") || !strings.Contains(css, "grid-area: 1 / 1") {
		t.Fatal("missing photo label rules")
	}
}
