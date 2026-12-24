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
`

func (r *renderer) labelWithIcon(n design.Node, label string) string {
	if !n.HasLabelIcon() {
		return label
	}
	name := n.Prop("labelIcon")
	artwork := design.IconSVG(name, "")
	if asset, local := strings.CutPrefix(name, design.AssetPrefix); local {
		if _, available := r.src.AssetSize(asset); available {
			artwork = fmt.Sprintf(`<img src="%s" alt="">`, esc(r.assetSrc(name)))
		}
	}
	if artwork == "" {
		return label
	}
	if r.src.Preview && n.Type != design.NodeButton {
		label = `<span data-studiora-label-copy>` + label + "</span>"
	}
	if n.Prop("labelIconPosition") == "end" {
		return label + `<span class="studiora-label-icon is-end" aria-hidden="true">` + artwork + "</span>"
	}
	return `<span class="studiora-label-icon is-start" aria-hidden="true">` + artwork + "</span>" + label
}
