package stylecss

import (
	"fmt"
	"strings"

	"studiora/internal/domain/design"
)

// AspectRatio is the CSS aspect-ratio of an imageRatio value.
func AspectRatio(ratio string) string {
	if ratio == "natural" {
		return "auto"
	}
	return strings.ReplaceAll(ratio, ":", " / ")
}

func captioned(n design.Node) bool { return strings.TrimSpace(n.Prop("caption")) != "" }

// ImageWidthOnFigure reports whether an image's width sizes its figure rather
// than the picture: a label must cover only the photo, and a percentage would
// otherwise shrink an uncaptioned figure inside a row.
func ImageWidthOnFigure(n design.Node) bool {
	if PhotoLabelClass(n) != "" {
		return true
	}
	if captioned(n) {
		return false
	}
	for key, value := range n.Props {
		if base, _ := design.SplitProp(key); base == "width" && strings.HasSuffix(value, "%") {
			return true
		}
	}
	return false
}

// figureProp reports a style that places the figure, not the picture in it.
func figureProp(base string) bool {
	switch base {
	case "margin", "textAlign", "alignSelf", "hidden", "boxWidth", "minWidth", "maxWidth", "width", "rotate", "animation", "animationDelay":
		return true
	}
	prop := design.StyleProps[base]
	return positionProp(base) || prop.Kind == design.KindSpacing && prop.Auto
}

// imageRules sizes and frames the media, not its wrapper, so a caption stays
// in the natural flow below it. The other box styles and alignment stay on
// the node. The source file is never cropped, only its display.
func (o Options) imageRules(b *strings.Builder, t design.Tokens, n design.Node, sel string, p map[string]string) {
	label, onFigure := PhotoLabelClass(n) != "", ImageWidthOnFigure(n)
	wholePicture := o.ImageFigure && !captioned(n)
	sized := false
	for key, value := range p {
		base, _ := design.SplitProp(key)
		sized = sized || value != "" && (base == "width" || base == "boxWidth")
	}
	sized = sized || n.Prop("width") != ""
	target := sel + ":where(img), " + sel + ":where(figure) > :where(img), " + sel + ":where(figure) > :where(a) > :where(img)"
	media := map[string]string{}
	heights, framed, shaped := false, false, false
	for key, value := range p {
		base, device := design.SplitProp(key)
		suffix := ""
		if device != "" {
			suffix = "@" + string(device)
		}
		box := false
		switch base {
		case "boxHeight", "minHeight", "maxHeight":
			heights = true
			box = base == "boxHeight" && n.HasImageFrame()
		case "imageRatio":
			framed, shaped = true, true
			box = value != "natural"
		case "imageFit":
			framed = true
		case "imagePosition":
		case "width":
			if onFigure {
				continue
			}
		default:
			if !wholePicture || figureProp(base) {
				continue
			}
		}
		media[key] = value
		delete(p, key)
		if box && !sized {
			// A crop needs a box: fill the available width unless one is set.
			media["imageFill"+suffix] = "true"
		}
	}
	if len(media) != 0 {
		if media["imageFit"] == "" && (heights || framed) {
			fit := "contain"
			if shaped {
				fit = "cover"
			}
			fmt.Fprintf(b, "%s { object-fit: %s; }\n", target, fit)
		}
		o.Rules(b, t, n.Type, target, media)
	}
	boxed, radius := onFigure && n.Prop("width") != "", false
	for key := range p {
		base, _ := design.SplitProp(key)
		boxed = boxed || base == "boxWidth" || base == "width"
		radius = radius || base == "borderRadius"
	}
	if boxed && (wholePicture || heights || framed) && (label || captioned(n) || o.ImageFigure) {
		// The figure has the width; the picture fills it.
		fmt.Fprintf(b, "%s { %s; }\n", target, imageFill)
	}
	if boxed && framed && label {
		// A cropped photo fills its figure, and its label follows.
		fmt.Fprintf(b, "%s { --studiora-photo-track: 100%%; }\n", sel)
	}
	if radius && o.ImageFigure {
		fmt.Fprintf(b, "%s { border-radius: inherit; }\n", target)
	}
	o.Rules(b, t, n.Type, sel, p)
	if wholePicture && o.CentredFlow != "" {
		widths := map[string]string{}
		for key, value := range p {
			if base, _ := design.SplitProp(key); base == "boxWidth" || base == "width" {
				widths[key] = value
			}
		}
		if len(widths) != 0 {
			o.Rules(b, t, n.Type, o.PhotoInFlow(b, sel), widths)
		}
	}
}

// PhotoInFlow writes the layout of an uncaptioned photo's figure sel inside a
// parent that centres its children, and returns the selector of the picture,
// whose width is then the one the photo asks for.
func (o Options) PhotoInFlow(b *strings.Builder, sel string) string {
	figure := ":root " + o.CentredFlow + " > " + strings.TrimPrefix(sel, ":root ")
	fmt.Fprintf(b, "%s { width: 100%%; max-width: 100%%; }\n", figure)
	fmt.Fprintf(b, "%[1]s > img { max-width: min(100%%, %[2]s); margin-inline: max(0px, (100%% - %[2]s) / 2); }\n", figure, o.ContentWidth)
	return figure + " > img"
}

// imageFill also reaches a labelled photo, whose own rules keep the picture's
// natural width unless this property says otherwise.
const imageFill = "width: 100%; --studiora-photo-size: 100%"
