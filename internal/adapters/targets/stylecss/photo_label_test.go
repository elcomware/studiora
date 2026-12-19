package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestPhotoLabelExactBackgroundChangesOnlyItsCaptionAndChoosesContrast(t *testing.T) {
	imageLabel := func(hex string) design.Node {
		return design.Node{Type: design.NodeImage, Props: map[string]string{
			"caption": "Founder", "captionPlacement": "overlay", "captionFixedBackground": hex,
		}}
	}
	light, dark := imageLabel("#fef2c1"), imageLabel("#173d54")
	d := design.Document{Schema: 24, Pages: []design.Page{{Nodes: []design.Node{light, dark}}}}
	css := PhotoLabelCSS(&d)
	for _, tt := range []struct {
		node               design.Node
		class, declaration string
	}{
		{light, "photo-label-fixed-fef2c1", "color: #000; background: #fef2c1;"},
		{dark, "photo-label-fixed-173d54", "color: #fff; background: #173d54;"},
	} {
		if !strings.Contains(PhotoLabelClass(tt.node), tt.class) ||
			!strings.Contains(css, "figure."+tt.class+" > figcaption { "+tt.declaration+" }") {
			t.Fatalf("wrong caption colour and contrast: %s", tt.class)
		}
	}
	if strings.Index(css, "(forced-colors: active)") < strings.Index(css, "background: #173d54") {
		t.Fatal("forced colours lost priority")
	}
}
