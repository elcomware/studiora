package wordpress

import (
	"fmt"
	"hash/fnv"
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

// An image's authored width normally becomes the Image block's own width, so
// it stays editable in WordPress. Three cases belong to the figure instead: a
// percentage without a caption, because the block's figure would otherwise
// shrink around the picture inside a row; a label on the photo, which must
// cover the picture and not the space beside it; and a width that changes
// per device, because the block's inline width would beat the device rules.

// figureWidthClass is the class that sizes n's figure, or "" when the width
// is the block's own or not set.
func figureWidthClass(n design.Node) string {
	width := n.Prop("width")
	if n.Type != design.NodeImage || width == "" {
		return ""
	}
	label := stylecss.PhotoLabelClass(n) != ""
	if !label {
		perDevice := false
		for k, v := range n.Props {
			base, dev := design.SplitProp(k)
			perDevice = perDevice || base == "width" && dev != "" && v != ""
		}
		captioned := strings.TrimSpace(n.Prop("caption")) != ""
		if !perDevice && (captioned || !strings.HasSuffix(width, "%")) {
			return ""
		}
	}
	h := fnv.New32a()
	fmt.Fprintf(h, "%s\x00%t", width, label)
	return fmt.Sprintf("studiora-image-width-%08x", h.Sum32())
}

// writeFigureWidths writes the rules for figureWidthClass. They come before
// the node styles, whose device rules have the same weight.
func writeFigureWidths(b *strings.Builder, d *design.Document) {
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
		}
		return false
	})
}
