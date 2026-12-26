package html

import (
	"fmt"
	"strings"

	"studiora/internal/domain/design"
)

const labelIconCSS = `
.studiora-label-icon { display: inline-flex; inline-size: 1em; block-size: 1em; vertical-align: -.12em; }
.studiora-label-icon > :is(svg, img) { inline-size: 100%; block-size: 100%; object-fit: contain; }
.studiora-label-icon.is-start { margin-inline-end: .42em; }
.studiora-label-icon.is-end { margin-inline-start: .42em; }
.button:has(> .studiora-label-icon.is-edge) { display: inline-flex; justify-content: space-between; align-items: center; }
.studiora-label-icon.is-edge { flex: none; }
:is(p, h1, h2, h3, h4, h5, h6) > .studiora-label-icon.is-edge { float: inline-end; margin-block-start: calc((1lh - 1em) / 2); }
`

func (r *renderer) labelArtwork(n design.Node) string {
	if !n.HasLabelIcon() {
		return ""
	}
	name := n.Prop("labelIcon")
	artwork := design.IconSVG(name, "")
	if asset, local := strings.CutPrefix(name, design.AssetPrefix); local {
		if _, available := r.src.AssetSize(asset); available {
			artwork = fmt.Sprintf(`<img src="%s" alt="">`, esc(r.assetSrc(name)))
		}
	}
	return artwork
}

func (r *renderer) hasLabelArtwork(n design.Node) bool { return r.labelArtwork(n) != "" }

func (r *renderer) labelWithIcon(n design.Node, label string) string {
	artwork := r.labelArtwork(n)
	if artwork == "" {
		return label
	}
	if r.src.Preview {
		label = `<span data-studiora-label-copy>` + label + "</span>"
	}
	switch n.Prop("labelIconPosition") {
	case "end", "edge":
		class := "studiora-label-icon is-end"
		if n.Prop("labelIconPosition") == "edge" {
			class += " is-edge"
		}
		return label + `<span class="` + class + `"` + iconStyle(n, "margin-inline-start") + ` aria-hidden="true">` + artwork + "</span>"
	}
	return `<span class="studiora-label-icon is-start"` + iconStyle(n, "margin-inline-end") + ` aria-hidden="true">` + artwork + "</span>" + label
}

func iconStyle(n design.Node, side string) string {
	var style []string
	if gap := n.Prop("labelIconGap"); gap != "" {
		style = append(style, side+":"+gap)
	}
	if size := n.Prop("labelIconSize"); size != "" {
		style = append(style, "inline-size:"+size, "block-size:"+size)
	}
	return styleAttr(style)
}
