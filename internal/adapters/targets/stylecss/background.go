package stylecss

import (
	"html"
	"strconv"
	"strings"

	"studiora/internal/domain/design"
)

// BackgroundLayerProp reports whether a prop takes part in the image stack.
// Targets that need theme-relative URLs can move this stack as one rule.
func BackgroundLayerProp(key string) bool {
	base, _ := design.SplitProp(key)
	switch base {
	case "backgroundImage", "backgroundSize", "backgroundWidth", "backgroundRepeat", "backgroundPosition", "backgroundInset", "backgroundAttachment", "backgroundVideo", "backgroundMode",
		"gradientType", "gradientFrom", "gradientVia", "gradientTo", "gradientAngle", "gradientFromStop", "gradientViaStop", "gradientToStop", "texture", "textureTone", "textureOpacity", "backgroundOverlay", "backgroundOverlayOpacity":
		return true
	}
	return false
}

// UsesBackgroundDepth distinguishes the layered S5 rules from existing image rules.
func UsesBackgroundDepth(props map[string]string) bool {
	for key, value := range props {
		base, _ := design.SplitProp(key)
		switch base {
		case "backgroundWidth", "backgroundRepeat", "backgroundInset", "backgroundAttachment", "backgroundVideo", "backgroundMode", "gradientType", "gradientFrom", "gradientVia", "gradientTo", "gradientAngle", "gradientFromStop", "gradientViaStop", "gradientToStop", "texture", "textureTone", "textureOpacity", "backgroundOverlay", "backgroundOverlayOpacity":
			if value != "" {
				return true
			}
		}
	}
	return false
}

func (o Options) imageURL(url string) string {
	if strings.HasPrefix(url, design.AssetPrefix) {
		url = o.AssetPrefix + url
	}
	return `url("` + url + `")`
}

// backgroundDeclarations takes the effective values for one viewport. An
// override to one layer must retain the other layers from smaller viewports.
func (o Options) backgroundDeclarations(props map[string]string) []string {
	var images []string
	if texture := design.TextureImageWithOpacity(props["texture"], props["textureTone"], props["textureOpacity"]); texture != "" {
		images = append(images, texture)
	}
	from, to := props["gradientFrom"], props["gradientTo"]
	opacity := props["backgroundOverlayOpacity"]
	if from != "" && to != "" {
		via := props["gradientVia"]
		if via != "" {
			via = tint(o.Vars.Color(via), opacity, 100)
		}
		images = append(images, design.Gradient{
			Type: props["gradientType"], Angle: props["gradientAngle"],
			From: tint(o.Vars.Color(from), opacity, 100), FromStop: props["gradientFromStop"],
			Via: via, ViaStop: props["gradientViaStop"],
			To: tint(o.Vars.Color(to), opacity, 100), ToStop: props["gradientToStop"],
		}.Image())
	} else if color := props["backgroundOverlay"]; color != "" {
		shade := tint(o.Vars.Color(color), opacity, 45)
		images = append(images, design.GradientImage(shade, shade, "180"))
	}
	decorations := len(images)
	if image := props["backgroundImage"]; image != "" {
		url := o.imageURL(image)
		if props["backgroundMode"] != "" {
			url = "var(" + backgroundStill + ", " + url + ")"
		}
		images = append(images, url)
	}
	var out []string
	if len(images) > 0 {
		out = append(out, "background-image: "+strings.Join(images, ", "))
	}
	// Image controls apply to the authored file after any decorative
	// layers. A texture keeps its original tile size when there is no file.
	if decorations == 0 || len(images) > decorations {
		size := props["backgroundSize"]
		if width := props["backgroundWidth"]; width != "" {
			size = width + " auto"
		}
		if size != "" {
			out = append(out, "background-size: "+strings.Repeat("auto, ", decorations)+size)
		}
		if repeat := props["backgroundRepeat"]; repeat != "" {
			out = append(out, "background-repeat: "+strings.Repeat("repeat, ", decorations)+repeat)
		}
		if position := backgroundPlace(props["backgroundPosition"], props["backgroundInset"]); position != "" {
			out = append(out, "background-position: "+strings.Repeat("0% 0%, ", decorations)+position)
		}
	}
	if attachment := props["backgroundAttachment"]; attachment != "" {
		out = append(out, "background-attachment: "+attachment)
	}
	return out
}

// backgroundPlace moves a picture inwards from the edges its position names.
func backgroundPlace(position, inset string) string {
	if position == "" || position == "center" || inset == "" {
		return position
	}
	edges := strings.Fields(position)
	if len(edges) == 1 {
		return edges[0] + " " + inset + " center"
	}
	// CSS reads the pair in either order.
	return edges[0] + " " + inset + " " + edges[1] + " " + inset
}

// tint changes the alpha of a backdrop layer, not the contents of its
// host. Existing gradients stay opaque unless the designer changes opacity.
func tint(color, opacity string, fallback int) string {
	pct, err := strconv.Atoi(opacity)
	if err != nil || pct < 0 || pct > 100 {
		pct = fallback
	}
	if pct == 100 {
		return color
	}
	return "color-mix(in srgb, " + color + " " + strconv.Itoa(pct) + "%, transparent)"
}

const (
	BackgroundVideoHost  = "has-background-video"
	BackgroundVideoClass = "studiora-background-video"
)

// BackgroundVideoCSS places decorative media between the host's background
// colour and the texture/gradient/image pseudo-element without adding flow space.
const BackgroundVideoCSS = `.` + BackgroundVideoHost + ` { position: relative; isolation: isolate; }
body.` + BackgroundVideoHost + ` { min-height: 100vh; min-height: 100dvh; }
.` + BackgroundVideoHost + `::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; border-radius: inherit;
}
.` + BackgroundVideoHost + ` > .` + BackgroundVideoClass + ` {
  position: absolute; inset: 0; z-index: -2; display: block; width: 100%; height: 100%; max-width: none;
  margin: 0; object-fit: cover; pointer-events: none; border-radius: inherit;
}
@media (prefers-reduced-motion: reduce) {
  .` + BackgroundVideoHost + ` > .` + BackgroundVideoClass + ` { display: none; }
}
`

// SupportsBackgroundVideo identifies containers whose rendered element can
// contain a video without changing list, social link or table-row semantics.
func SupportsBackgroundVideo(kind design.NodeType) bool {
	switch kind {
	case design.NodeGroup, design.NodeColumns, design.NodeColumn, design.NodeTable,
		design.NodeSlideshow, design.NodeSlide, design.NodeArea:
		return true
	}
	return false
}

// BackgroundVideoMarkup renders the decorative media shared by both targets.
func BackgroundVideoMarkup(src string) string {
	return `<video class="` + BackgroundVideoClass + `" src="` + html.EscapeString(src) +
		`" autoplay muted loop playsinline aria-hidden="true" tabindex="-1"></video>`
}
