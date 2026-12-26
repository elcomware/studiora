package wordpress

import (
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"strings"

	"studiora/internal/domain/design"
)

func labelIconClass(n design.Node) string {
	if !n.HasLabelIcon() {
		return ""
	}
	key := n.Prop("labelIcon") + ":" + string(n.Type) + ":" + n.Prop("labelIconPosition")
	if gap := n.Prop("labelIconGap"); gap != "" {
		key += ":" + gap
	}
	if size := n.Prop("labelIconSize"); size != "" {
		key += ":size:" + size
	}
	sum := sha256.Sum256([]byte(key))
	return fmt.Sprintf("studiora-label-icon-%x", sum[:10])
}

func classWithLabelIcon(n design.Node, attrs map[string]any, class string) string {
	if iconClass := labelIconClass(n); iconClass != "" {
		prior, _ := attrs["className"].(string)
		attrs["className"] = strings.TrimSpace(join(prior, iconClass))
		return strings.TrimSpace(join(class, iconClass))
	}
	return class
}

// Empty generated content is decorative. It leaves core Button, Heading and
// Paragraph serialization, the label, and the link unchanged and editable.
func writeLabelIconCSS(b *strings.Builder, d *design.Document, assetSize func(string) (int64, bool)) {
	used := map[string]bool{}
	add := func(_ string, n design.Node) {
		class := labelIconClass(n)
		if class == "" || used[class] {
			return
		}
		used[class] = true
		name := n.Prop("labelIcon")
		media := ""
		if svg := design.IconSVG(name, ""); svg != "" {
			uri := "data:image/svg+xml;base64," + base64.StdEncoding.EncodeToString([]byte(svg))
			media = fmt.Sprintf(`background-color: currentColor; mask: url("%s") center / contain no-repeat;`, uri)
		} else if local := themeAsset(name); local != "" && assetSize != nil {
			if _, available := assetSize(local); available {
				media = fmt.Sprintf(`background: url("assets/%s") center / contain no-repeat;`, local)
			}
		}
		if media == "" {
			return
		}
		selector := "." + class
		if n.Type == design.NodeButton {
			selector += " > .wp-block-button__link"
		}
		if n.Type == design.NodeDetails {
			selector += " > summary"
		}
		side, margin := "::before", "margin-inline-end"
		position, gap := n.Prop("labelIconPosition"), n.Prop("labelIconGap")
		if position != "" {
			side, margin = "::after", "margin-inline-start"
		}
		if position == "edge" && n.Type != design.NodeButton {
			// Words can hold links and colours, so the icon floats instead of
			// making each of them a flexible item.
			media += " float: inline-end; margin-block-start: calc((1lh - 1em) / 2);"
		} else if position == "edge" {
			media += " flex: none;"
			fmt.Fprintf(b, "%s { display: inline-flex; justify-content: space-between; align-items: center; }\n", selector)
		}
		if gap == "" {
			gap = ".42em"
		}
		size := n.Prop("labelIconSize")
		if size == "" {
			size = "1em"
		}
		fmt.Fprintf(b, "%s%s { content: \"\"; display: inline-block; inline-size: %s; block-size: %s; vertical-align: -.12em; %s: %s; %s }\n",
			selector, side, size, size, margin, gap, media)
		if design.DirectionalIcon(name) {
			fmt.Fprintf(b, "%s:dir(rtl)%s { transform: scaleX(-1); }\n", selector, side)
		}
	}
	for _, p := range d.Parts {
		walkAnchorNodes("", p.Nodes, add)
	}
	for _, t := range d.Templates {
		walkAnchorNodes("", t.Nodes, add)
	}
	for _, p := range d.Pages {
		walkAnchorNodes("", p.Nodes, add)
	}
}
