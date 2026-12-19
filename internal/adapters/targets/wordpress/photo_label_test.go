package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestPhotoLabelUsesNativeEditableImageCaption(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Templates[0].Nodes = append(d.Templates[0].Nodes, design.Node{Type: design.NodeImage, Props: map[string]string{
		"src": "https://example.com/founder.png", "alt": "Founder portrait", "caption": "Founder & director",
		"captionPlacement": "overlay", "captionTone": "blue",
	}})
	upgraded := d.ForWrite()
	bundle := compileStarterTheme(t, &upgraded)
	markup := string(bundle.Files[bundle.Root+"/templates/"+d.Templates[0].ID+".html"])
	checkBlocks(t, "photo label", markup)
	for _, want := range []string{`<!-- wp:image {"className":"studiora-photo-label photo-label-blue"} -->`, `<figcaption class="wp-element-caption">Founder &amp; director</figcaption>`} {
		if !strings.Contains(markup, want) {
			t.Errorf("missing %q in native block", want)
		}
	}
	if !strings.Contains(string(bundle.Files[bundle.Root+"/theme.json"]), "photo-label-blue") {
		t.Fatal("missing photo label rules in theme JSON")
	}
}
