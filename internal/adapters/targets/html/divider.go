package html

import (
	"fmt"
	"strings"

	"studiora/internal/domain/design"
)

func (r *renderer) divider(n design.Node, m, sc string, edge []string) {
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
		custom = edge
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

// dividerEdge uses only authored solid palette tokens on the immediate
// neighbour. It does not sample images, gradients or destination CSS.
func (r *renderer) dividerEdge(decls []string, nodes []design.Node, i int, property, fallback string) []string {
	var neighbour design.Node
	if i >= 0 && i < len(nodes) {
		neighbour = nodes[i]
	}
	add := func(device design.Device, fallback string) {
		key, suffix := "background", ""
		if device != "" {
			key += "@" + string(device)
			suffix = "-" + string(device)
		}
		value := fallback
		if slug := neighbour.Prop(key); slug != "" {
			if _, ok := r.doc.Tokens.Color(slug); ok {
				value = "var(--color-" + slug + ")"
			}
		}
		if value != "" {
			decls = append(decls, property+suffix+":"+value)
		}
	}
	add("", fallback)
	add(design.DeviceMobile, "")
	for _, bp := range design.Breakpoints {
		add(bp.Device, "")
	}
	return decls
}

// Shape edges use the same mobile-only and cumulative device cascade as the
// adjacent sections. The selector stays scoped to the existing shape element.
func dividerEdgeCSS() string {
	var css strings.Builder
	const shape = ".studiora-divider.divider-kind-shape"
	before, after := "var(--divider-before,transparent)", "var(--divider-after,currentColor)"
	tier := func(property, device, fallback string) string {
		return "var(" + property + "-" + device + "," + fallback + ")"
	}
	write := func(query, before, after string) {
		fmt.Fprintf(&css, "@media %s { %s { background-color:%s; } %s::before { background-color:%s; } }\n", query, shape, before, shape, after)
	}
	phone := string(design.DeviceMobile)
	write("(width < "+design.Breakpoints[0].MinWidth+")", tier("--divider-before", phone, before), tier("--divider-after", phone, after))
	for _, bp := range design.Breakpoints {
		device := string(bp.Device)
		before, after = tier("--divider-before", device, before), tier("--divider-after", device, after)
		write("(min-width: "+bp.MinWidth+")", before, after)
	}
	return css.String()
}
