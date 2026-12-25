package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestGradientShapeStopsAndMiddleColour(t *testing.T) {
	for want, props := range map[string]map[string]string{
		"background-image: linear-gradient(20deg, C(ink) 10%, C(accent) 40%, C(paper) 90%)": {
			"gradientFrom": "ink", "gradientVia": "accent", "gradientTo": "paper", "gradientAngle": "20",
			"gradientFromStop": "10", "gradientViaStop": "40", "gradientToStop": "90"},
		"background-image: radial-gradient(circle at center, C(ink), C(paper))": {
			"gradientType": "radial", "gradientFrom": "ink", "gradientTo": "paper", "gradientAngle": "20"},
	} {
		var css strings.Builder
		opts.Rules(&css, tokens, design.NodeGroup, ".hero", props)
		if !strings.Contains(css.String(), want) {
			t.Errorf("missing %s in\n%s", want, css.String())
		}
	}
}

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

func TestPictureHasItsOwnWidthPlaceAndRepeat(t *testing.T) {
	var css strings.Builder
	opts.Rules(&css, tokens, design.NodeGroup, ".art", map[string]string{"backgroundImage": "assets/a.png", "backgroundSize": "cover",
		"backgroundWidth": "430px", "backgroundRepeat": "no-repeat", "backgroundPosition": "bottom right", "backgroundInset": "1rem", "backgroundInset@desktop": "2rem", "texture": "dots"})
	for _, want := range []string{"background-size: auto, 430px auto", "background-repeat: repeat, no-repeat",
		"background-position: 0% 0%, bottom 1rem right 1rem", "background-position: 0% 0%, bottom 2rem right 2rem"} {
		if !strings.Contains(css.String(), want) {
			t.Errorf("missing %q in\n%s", want, css.String())
		}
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

func TestBackdropTintAndGradientStayInTheBackgroundStack(t *testing.T) {
	var css strings.Builder
	props := map[string]string{
		"backgroundImage": "assets/hero.png", "backgroundVideo": "assets/hero.webm",
		"backgroundOverlay": "ink", "backgroundOverlayOpacity": "44",
		"gradientFrom": "ink", "gradientTo": "paper", "gradientAngle": "90",
		"backgroundOverlayOpacity@tablet": "65", "backgroundSize": "cover",
	}
	opts.Rules(&css, tokens, design.NodeGroup, ".hero", props)
	got := css.String()
	for _, want := range []string{
		".hero.has-background-video::before", "color-mix(in srgb, C(ink) 44%, transparent)",
		"color-mix(in srgb, C(paper) 44%, transparent)", "color-mix(in srgb, C(ink) 65%, transparent)",
		`background-size: auto, cover`, `url("../assets/hero.png")`,
	} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %s in %s", want, got)
		}
	}
}

func TestSolidBackdropUsesModerateDefaultOpacity(t *testing.T) {
	var css strings.Builder
	opts.Rules(&css, tokens, design.NodeGroup, ".hero", map[string]string{"backgroundOverlay": "ink"})
	if !strings.Contains(css.String(), "linear-gradient(180deg, color-mix(in srgb, C(ink) 45%, transparent), color-mix(in srgb, C(ink) 45%, transparent))") {
		t.Fatalf("solid tint must not obscure the page: %s", css.String())
	}
}

func TestTextureOpacityFadesOnlyThePatternAcrossViewportOverrides(t *testing.T) {
	var css strings.Builder
	opts.Rules(&css, tokens, design.NodeGroup, ".shared", map[string]string{
		"texture": "dots", "textureOpacity": "37", "textureOpacity@tablet": "0", "textureOpacity@desktop": "100",
		"backgroundImage": "assets/wall.png", "backgroundOverlay": "ink", "backgroundOverlayOpacity": "45",
	})
	got := css.String()
	for _, want := range []string{"opacity='.37'", "opacity='0'", "opacity='1'", "45%, transparent)", `url("../assets/wall.png")`} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %s in\n%s", want, got)
		}
	}
	if strings.Contains(got, "opacity:") {
		t.Fatal("texture opacity must not fade the whole container")
	}
}
