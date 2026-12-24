package wordpress

import (
	"fmt"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

// Schema batch S2 on WordPress. Logo, tagline and copyright are plain core
// blocks carrying the design's own text and image, so a fresh WordPress
// shows them with no settings to fill in. Social links use core's
// social-link blocks, whose icons WordPress draws.

func newBlockWriter(src ports.Source) *blockWriter {
	name := src.Name
	if name == "" {
		name = src.Design.Meta.Name
	}
	return &blockWriter{doc: src.Design, year: src.Year, name: name, slug: src.Slug, live: src.Live, language: src.Design.DefaultContentLanguage()}
}

func (w *blockWriter) siteLogo(n design.Node) {
	if name := themeAsset(n.Prop("src")); name != "" {
		w.assetImage(name, func(w *blockWriter, src string) { w.siteLogoBlock(n, src) })
		return
	}
	w.siteLogoBlock(n, n.Prop("src"))
}

func (w *blockWriter) siteLogoBlock(n design.Node, src string) {
	attrs := map[string]any{"linkDestination": "custom", "className": "site-logo"}
	class := "wp-block-image site-logo"
	style := ""
	if width := n.Prop("width"); width != "" {
		attrs["width"] = width
		class += " is-resized"
		style = ` style="width:` + esc(width) + `"`
	}
	class = join(class, classed(n, attrs))
	alt := n.Prop("alt")
	if alt == "" {
		alt = w.name
	}
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("image", attrs)
	w.raw(fmt.Sprintf(`<figure class="%s"%s><a href="/"><img src="%s" alt="%s"%s/></a></figure>`, class, id, esc(src), esc(alt), style))
	w.close("image")
}

// paragraph writes a core paragraph with extra classes and plain text.
func (w *blockWriter) paragraph(n design.Node, className, text string) {
	attrs := map[string]any{"className": className}
	class := className
	if a := n.Prop("align"); a != "" {
		attrs["align"] = a
		class = "has-text-align-" + a + " " + class
	}
	class = join(class, classed(n, attrs))
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("paragraph", attrs)
	w.raw(`<p class="` + class + `"` + id + `>` + esc(text) + `</p>`)
	w.close("paragraph")
}

var justifyWP = map[string]string{"start": "left", "center": "center", "end": "right"}

func (w *blockWriter) socialLinks(n design.Node) {
	size := n.Prop("size")
	if size == "" {
		size = "normal"
	}
	sizeClass := "has-" + size + "-icon-size"
	attrs := map[string]any{"size": sizeClass, "className": "is-style-logos-only"}
	if j := n.Prop("justify"); j != "" {
		attrs["layout"] = map[string]any{"type": "flex", "justifyContent": justifyWP[j]}
	}
	class := join("wp-block-social-links "+sizeClass+" is-style-logos-only", classed(n, attrs))
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("social-links", attrs)
	w.raw(`<ul class="` + class + `"` + id + `>`)
	for _, c := range n.Children {
		if code, _ := design.MediaPlaceholder(c); code != "" {
			continue
		}
		a := map[string]any{"url": c.Prop("url"), "service": c.Prop("service"), "label": design.SocialLabel(c)}
		classed(c, a)
		dynamicAnchor(c, a)
		w.void("social-link", a)
	}
	w.raw(`</ul>`)
	w.close("social-links")
}

// templatePart writes a part reference. The header group carries the
// overlay layout and WordPress's native sticky positioning.
func (w *blockWriter) templatePart(n design.Node) {
	part, _ := w.doc.Part(n.Prop("ref"))
	attrs := map[string]any{"slug": part.ID, "area": wpArea(part.Area)}
	nodeClass := classed(n, attrs)
	switch part.Area {
	case design.AreaFooter:
		attrs["className"] = join(stylecss.FooterRegionClass, nodeClass)
	case design.AreaBeforeHeader:
		attrs["className"] = join(stylecss.BeforeHeaderClass, nodeClass)
	case design.AreaAfterFooter:
		attrs["className"] = join(stylecss.AfterFooterClass, nodeClass)
	}
	dynamicAnchor(n, attrs)
	if !part.Sticky && !part.Overlay {
		w.void("template-part", attrs)
		return
	}
	group := map[string]any{"layout": map[string]any{"type": "default"}}
	class := "wp-block-group"
	if part.Sticky {
		group["style"] = map[string]any{"position": map[string]any{"type": "sticky", "top": "0px"}}
	}
	if part.Overlay {
		group["className"] = headerOverlayClass
		class = join(class, headerOverlayClass)
	} else {
		bg := w.doc.Tokens.Base.Background
		group["backgroundColor"] = bg
		class = join(class, "has-"+presetSlug(bg)+"-background-color has-background")
	}
	w.open("group", group)
	w.raw(`<div class="` + class + `">`)
	w.void("template-part", attrs)
	w.raw(`</div>`)
	w.close("group")
}
