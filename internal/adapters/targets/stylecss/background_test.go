package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestBackgroundLayersKeepTheirOrderAcrossDeviceOverrides(t *testing.T) {
	var css strings.Builder
	opts.Rules(&css, tokens, design.NodeGroup, ".hero", map[string]string{
		"texture": "dots", "textureTone@desktop": "light",
		"gradientFrom": "ink", "gradientTo": "paper", "gradientAngle@tablet": "45",
		"backgroundImage": "assets/wall.png", "backgroundSize": "cover",
		"backgroundImage@desktop": "assets/alternate.png", "backgroundAttachment": "fixed",
	})
	got := css.String()
	for _, want := range []string{
		`background-image: ` + design.TextureImage("dots", "dark") + `, linear-gradient(180deg, C(ink), C(paper)), url("../assets/wall.png")`,
		`background-image: ` + design.TextureImage("dots", "dark") + `, linear-gradient(45deg, C(ink), C(paper)), url("../assets/wall.png")`,
		`background-image: ` + design.TextureImage("dots", "light") + `, linear-gradient(45deg, C(ink), C(paper)), url("../assets/alternate.png")`,
		`background-size: auto, auto, cover`, `background-attachment: fixed`,
	} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %s in\n%s", want, got)
		}
	}
}

func TestBackgroundImagePaintsAboveVideoAndFallsBackWithoutIt(t *testing.T) {
	var css strings.Builder
	opts.Rules(&css, tokens, design.NodeGroup, ".hero", map[string]string{
		"backgroundVideo": "assets/v.webm", "backgroundImage": "assets/wall.png", "background": "paper",
	})
	got := css.String()
	if !strings.Contains(got, `.hero:not(.has-background-video), .hero.has-background-video::before { background-image: url("../assets/wall.png"); }`) {
		t.Errorf("background layers should paint above video or directly on the host when the video is unavailable:\n%s", got)
	}
	if !strings.Contains(got, `.hero { background-color: C(paper); }`) {
		t.Errorf("background colour belongs behind the video:\n%s", got)
	}
}

func TestTextureKeepsItsTileSizeWithoutABackgroundImage(t *testing.T) {
	var css strings.Builder
	opts.Rules(&css, tokens, design.NodeGroup, ".textured", map[string]string{
		"texture": "dots", "backgroundSize": "cover", "backgroundPosition": "center",
	})
	got := css.String()
	if !strings.Contains(got, "background-image: "+design.TextureImage("dots", "dark")) ||
		strings.Contains(got, "background-size: cover") || strings.Contains(got, "background-position: center") {
		t.Errorf("image sizing and positioning must not scale a texture tile:\n%s", got)
	}
}
