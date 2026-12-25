package wordpress

import (
	"fmt"
	"hash/fnv"
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

// An image's authored width normally becomes the Image block's own width, so
// it stays editable in WordPress. Two cases belong to the figure instead: a
// percentage without a caption, because the block's figure would otherwise
// shrink around the picture inside a row; and a label on the photo, which
// must cover the picture and not the space beside it. A width that changes
// per device lives in the style class, because the block's inline width would
// beat the device rules.

// figureWidthClass is the class that sizes n's figure, or "" when the width
// is the block's own or not set.
func figureWidthClass(n design.Node) string {
	width := n.Prop("width")
	if n.Type != design.NodeImage || width == "" || !stylecss.ImageWidthOnFigure(n) {
		return ""
	}
	h := fnv.New32a()
	fmt.Fprintf(h, "%s\x00%t", width, stylecss.PhotoLabelClass(n) != "")
	return fmt.Sprintf("studiora-image-width-%08x", h.Sum32())
}

// imageShape gives the block its own aspect ratio and fit, which WordPress
// can edit, unless they change per device.
func imageShape(n design.Node, attrs map[string]any) []string {
	ratio := n.Prop("imageRatio")
	if ratio == "" || ratio == "natural" || n.VariesPerDevice("imageRatio", "imageFit", "boxHeight") {
		return nil
	}
	fit := n.Prop("imageFit")
	if fit == "" {
		fit = "cover"
	}
	if fit == "fill" {
		return nil // The block offers only Cover and Contain.
	}
	ratio = strings.TrimSuffix(strings.ReplaceAll(ratio, ":", "/"), "/1") // the block writes a square as 1
	attrs["aspectRatio"], attrs["scale"] = ratio, fit
	return []string{"aspect-ratio:" + ratio, "object-fit:" + fit}
}

// writeFigureWidths writes the rules for figureWidthClass. They come before
// the node styles, whose device rules have the same weight.
func writeFigureWidths(b *strings.Builder, d *design.Document) {
	if usesType(d, design.NodeImage) {
		// Core caps a photo at the content width, which can exceed a phone.
		b.WriteString(":root .is-layout-constrained > .wp-block-image:where(:not(.alignwide, .alignfull)) { max-width: min(100%, var(--wp--style--global--content-size)); }\n")
	}
	seen := map[string]bool{}
	usesNode(d, func(n design.Node) bool {
		class := figureWidthClass(n)
		if class == "" || seen[class] {
			return false
		}
		seen[class] = true
		fmt.Fprintf(b, ":root .%s { width: %s; max-width: 100%%; }\n", class, n.Prop("width"))
		if stylecss.PhotoLabelClass(n) == "" {
			fmt.Fprintf(b, ":root .%s > img { width: 100%%; }\n", class)
			fmt.Fprintf(b, "%s { width: %s; }\n", styleOpts.PhotoInFlow(b, ":root ."+class), n.Prop("width"))
		}
		return false
	})
}
