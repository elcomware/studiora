package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func imageCSS(o Options, props map[string]string) string {
	var b strings.Builder
	o.NodeRules(&b, tokens, design.Node{Type: design.NodeImage, Props: props}, ":root .photo", ":root .photo")
	return b.String()
}

func wantCSS(t *testing.T, css string, rules ...string) {
	t.Helper()
	for _, rule := range rules {
		if !strings.Contains(css, rule) {
			t.Errorf("missing %q in\n%s", rule, css)
		}
	}
}

const framedMedia = ":root .photo:where(img), :root .photo:where(figure) > :where(img), :root .photo:where(figure) > :where(a) > :where(img)"

func TestAPhotoShapeCropsThePictureAndFillsTheRoomItHas(t *testing.T) {
	css := imageCSS(opts, map[string]string{"imageRatio": "16:9", "imageRatio@mobile": "1:1", "imagePosition": "top left"})
	wantCSS(t, css, framedMedia+" { object-fit: cover; }", "aspect-ratio: 16 / 9", "aspect-ratio: 1 / 1", "object-position: top left", "width: 100%")
	sized := imageCSS(opts, map[string]string{"imageRatio": "4:3", "width": "300px", "imageFit": "contain"})
	wantCSS(t, sized, "object-fit: contain")
	if strings.Contains(sized, "width: 100%") {
		t.Errorf("a photo with a width must keep it:\n%s", sized)
	}
	wantCSS(t, imageCSS(opts, map[string]string{"imageRatio": "natural"}), "aspect-ratio: auto")
}

// Where a parent centres its children, an uncaptioned photo starts on the
// text column, as it does without a figure.
func TestAnUncaptionedPhotoKeepsItsPlaceInsideAFigure(t *testing.T) {
	figures := opts
	figures.ImageFigure, figures.CentredFlow, figures.ContentWidth = true, ".flow", "40rem"
	props := map[string]string{"boxWidth": "240px", "boxWidth@desktop": "300px", "borderRadius": "8px"}
	css := imageCSS(figures, props)
	wantCSS(t, css, ":root .flow > .photo { width: 100%; max-width: 100%; }",
		"margin-inline: max(0px, (100% - 40rem) / 2)", ":root .flow > .photo > img { width: 240px; }", ":root .flow > .photo > img { width: 300px; }")
	props["caption"] = "Low tide"
	if css := imageCSS(figures, props); strings.Contains(css, ".flow") {
		t.Errorf("a captioned figure is placed as one block:\n%s", css)
	}
}

func TestACroppedPhotoAndItsLabelFillTheFigure(t *testing.T) {
	props := map[string]string{"caption": "Low tide", "boxWidth": "300px", "boxHeight": "140px", "imageFit": "cover"}
	caption := design.Node{Type: design.NodeImage, Props: map[string]string{}}
	for key, value := range props {
		caption.Props[key] = value
	}
	props["captionPlacement"] = "overlay"
	wantCSS(t, imageCSS(opts, props), "--studiora-photo-track: 100%", "--studiora-photo-size: 100%")
	if Class(caption) == Class(design.Node{Type: design.NodeImage, Props: props}) {
		t.Error("a label and a caption need different rules, so different classes")
	}
}
