package html

import (
	"fmt"
	"strings"

	"studiora/internal/domain/design"
)

func (r *renderer) divider(n design.Node, m, sc string, edge [2]string) {
	kind := n.Prop("dividerKind")
	align := n.Prop("dividerAlign")
	if align == "" {
		align = "center"
	}
	topic := n.Prop("dividerTopic") == "true"
	semantics := ` aria-hidden="true"`
	if topic {
		semantics = ""
		if kind != "line" {
			semantics = ` role="separator"`
			if label := strings.TrimSpace(n.Prop("dividerText")); label != "" {
				semantics += fmt.Sprintf(` aria-label="%s"`, esc(label))
			}
		}
	}
	style := n.DividerStyle()
	if kind == "shape" || kind == "decorative" {
		style = kind
	}
	attrs := fmt.Sprintf(`%s data-divider-style="%s"%s`, classAttr("separator", "studiora-divider", "divider-align-"+align, "divider-kind-"+kind, sc), esc(style), semantics)
	if kind == "line" {
		r.w(`<hr%s%s>`, attrs, m)
		return
	}
	var custom []string
	if kind == "shape" {
		attrs += fmt.Sprintf(` data-divider-shape="%s"`, esc(n.Prop("dividerShape")))
		if edge[0] != "" {
			custom = append(custom, "--divider-before:"+edge[0])
		}
		if edge[1] != "" {
			custom = append(custom, "--divider-after:"+edge[1])
		}
	} else if kind == "decorative" {
		attrs += fmt.Sprintf(` data-divider-ornament="%s"`, esc(n.Prop("dividerOrnament")))
	} else {
		custom = append(custom, "--divider-gap:"+design.DividerGap(r.doc.Tokens, n.Prop("dividerGap")))
	}
	r.w(`<div%s%s%s>`, attrs, styleAttr(custom), m)
	switch kind {
	case "text":
		r.w(`<span class="divider-center">%s</span>`, esc(n.Prop("dividerText")))
	case "icon":
		r.w(`<span class="divider-center">%s</span>`, design.IconSVG(n.Prop("dividerIcon"), ""))
	case "image":
		ref := n.Prop("dividerImage")
		if hasAsset(r.src, ref) {
			r.w(`<span class="divider-center"><img src="%s" alt=""%s></span>`, esc(r.assetSrc(ref)), r.imageAttrs(ref, true))
		}
	}
	r.w(`</div>`)
}

func (r *renderer) dividerNeighbor(nodes []design.Node, i int, fallback string) string {
	if i >= 0 && i < len(nodes) {
		slug := nodes[i].Prop("background")
		if _, ok := r.doc.Tokens.Color(slug); ok {
			return "var(--color-" + slug + ")"
		}
	}
	return fallback
}
