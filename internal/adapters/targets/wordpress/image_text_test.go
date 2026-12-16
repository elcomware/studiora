package wordpress

import (
	"strings"
	"testing"

	"studiora/tests/fidelity/fixtures/imagetext"
)

func TestImageTextLayoutUsesNativeEditableBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Templates[0].Nodes = append(d.Templates[0].Nodes, imagetext.Behind())
	bundle := compileStarterTheme(t, d)
	template := string(bundle.Files[bundle.Root+"/templates/"+d.Templates[0].ID+".html"])
	checkBlocks(t, "image with text", template)
	for _, want := range []string{"<!-- wp:group", "<!-- wp:image", "<!-- wp:heading", "<!-- wp:button", "image-text-behind",
		"image-text-share-59", "image-text-opacity-85", "image-text-side-end", "image-text-focal-top-right", "studiora-image-text-media", "studiora-image-text-copy",
		"An existing caption", "An existing heading", "https://example.com/about"} {
		if !strings.Contains(template, want) {
			t.Errorf("missing %q in native blocks", want)
		}
	}
	css := string(bundle.Files[bundle.Root+"/theme.json"])
	if !strings.Contains(css, ".image-text-behind") || !strings.Contains(css, "--studiora-image-share:59%") || !strings.Contains(css, "--studiora-behind-focal: right top") {
		t.Errorf("theme JSON does not carry the layout and ratio")
	}
}
