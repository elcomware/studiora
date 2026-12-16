package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/tests/fidelity/fixtures/imagetext"
)

func TestImageTextLayoutUsesNativeEditableBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	behind := imagetext.Behind()
	behind.Props["imageTextTreatment"] = "frosted"
	d.Templates[0].Nodes = append(d.Templates[0].Nodes, behind)
	bundle := compileStarterTheme(t, d)
	template := string(bundle.Files[bundle.Root+"/templates/"+d.Templates[0].ID+".html"])
	checkBlocks(t, "image with text", template)
	for _, want := range []string{"<!-- wp:group", "<!-- wp:image", "<!-- wp:heading", "<!-- wp:button", "image-text-behind",
		"image-text-share-59", "image-text-treatment-frosted", "image-text-opacity-85", "image-text-side-end", "image-text-focal-top-right", "studiora-image-text-media", "studiora-image-text-copy",
		"An existing caption", "An existing heading", "https://example.com/about"} {
		if !strings.Contains(template, want) {
			t.Errorf("missing %q in native blocks", want)
		}
	}
	css := string(bundle.Files[bundle.Root+"/theme.json"])
	if !strings.Contains(css, ".image-text-behind") || !strings.Contains(css, "--studiora-image-share:59%") || !strings.Contains(css, "--studiora-behind-focal: right top") || !strings.Contains(css, "backdrop-filter: blur(9px)") {
		t.Errorf("theme JSON does not carry the layout and ratio")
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
	bundles, err := (Target{}).Compile(ports.Source{Kind: project.KindSite, Name: "Editorial", Slug: "editorial", Design: d})
	if err != nil || len(bundles) != 2 {
		t.Fatalf("compile editorial content: %v (bundles %d)", err, len(bundles))
	}
	markup := string(bundles[1].Files[bundles[1].Root+"/content.xml"])
	if strings.Contains(markup, token) || strings.Contains(markup, "imageTextSequence") {
		t.Fatal("export leaked editor-only run metadata")
	}
	for _, part := range []string{"image-text-left", "image-text-right", "<!-- wp:group", "<!-- wp:image", "<!-- wp:heading", "An existing heading"} {
		if !strings.Contains(markup, part) {
			t.Errorf("export missing %q", part)
		}
	}
}
