package wordpress

import (
	"fmt"
	"strings"

	"studiora/internal/adapters/targets/consent"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

// Schema batch S3 on WordPress: core list, quote, separator, video and
// table blocks. Icons have no core block, so they are written as a core
// HTML block holding Studiora's own SVG. Rich text is parsed and written
// again (design.InlineHTML); core rich text accepts the same inline tags.

func richText(n design.Node) string {
	if rich := n.Prop("rich"); rich != "" {
		if tree, err := design.ParseInline(rich); err == nil {
			return design.InlineHTML(presetInline(tree))
		}
	}
	return esc(n.Prop("text"))
}

func (w *blockWriter) list(n design.Node) {
	attrs := map[string]any{}
	tag, start := "ul", ""
	if n.Prop("ordered") == "true" {
		attrs["ordered"] = true
		tag = "ol"
		if n.Prop("reversed") == "true" {
			start = " reversed"
			attrs["reversed"] = true
		}
		if s := n.Prop("start"); s != "" && (s != "1" || n.Prop("reversed") == "true") {
			attrs["start"] = atoi(s)
			start += ` start="` + esc(s) + `"`
		}
	}
	style := ""
	if numberStyle := stylecss.ListNumberStyle(n); numberStyle != "" {
		attrs["type"] = numberStyle
		style = ` style="list-style-type:` + esc(numberStyle) + `"`
	}
	marker := strings.TrimSpace(join(stylecss.ListMarkerClass(n), stylecss.ListMarkerAppearanceClass(n, w.doc.Tokens)))
	marker = strings.TrimSpace(join(join(join(marker, stylecss.ListColumnsClass(n)), stylecss.ListInlineClass(n)), stylecss.StepListClass(n)))
	visitor, _ := n.VisitorListOptions()
	marker = strings.TrimSpace(join(marker, nativeVisitorListClass(visitor)))
	if marker != "" {
		attrs["className"] = marker
	}
	class := join(join("wp-block-list", marker), classed(n, attrs))
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("list", attrs)
	w.raw(fmt.Sprintf(`<%s%s class="%s"%s%s>`, tag, start, class, id, style))
	for _, c := range n.Children {
		if design.SectionSampleCopy(c) {
			continue
		}
		a := map[string]any{}
		marker := strings.TrimSpace(join(stylecss.ListItemMarkerClass(n, c), stylecss.FeatureStateClass(n, c)))
		if visitor.Categories && visitor.Anchor != "" {
			marker = strings.TrimSpace(join(marker, nativeVisitorItemClass(c.VisitorListCategory())))
		}
		if marker != "" {
			a["className"] = marker
		}
		cc := strings.TrimSpace(join(marker, classed(c, a)))
		id := blockAnchor(c.Prop("anchor"), a)
		w.open("list-item", a)
		if cc != "" {
			w.raw(`<li class="` + cc + `"` + id + `>`)
		} else {
			w.raw(`<li` + id + `>`)
		}
		if n.FeatureListActive() {
			if label := c.FeatureStatusText(w.language); label != "" {
				w.raw("<strong>" + esc(label) + "</strong>: ")
			}
		}
		w.raw(richText(c))
		if details, ok := c.ListItemDetails(); ok {
			w.richListItem(details)
		}
		if len(c.Children) > 0 {
			w.nodes(c.Children)
		}
		w.raw(`</li>`)
		w.close("list-item")
	}
	w.raw(fmt.Sprintf(`</%s>`, tag))
	w.close("list")
}

func (w *blockWriter) richListItem(d design.ListItemDetails) {
	w.plainGroup("studiora-rich-list-item", "", func() {
		if d.Summary != "" {
			w.node(design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": d.Summary}})
		}
		if d.Badge != "" {
			w.open("paragraph", map[string]any{"className": "studiora-rich-list-badge"})
			w.raw(`<p class="studiora-rich-list-badge"><strong>` + esc(d.Badge) + "</strong></p>")
			w.close("paragraph")
		}
		if d.Image != "" {
			w.node(design.Node{Type: design.NodeImage, Props: map[string]string{"src": d.Image, "alt": d.Alt}})
		}
		if d.ActionLabel != "" {
			w.node(design.Node{Type: design.NodeButton, Props: map[string]string{"text": d.ActionLabel, "url": d.Link, "style": "outline"}})
		}
	})
}

func (w *blockWriter) quote(n design.Node) {
	attrs := map[string]any{}
	class := "wp-block-quote"
	if a := n.Prop("align"); a != "" {
		attrs["textAlign"] = a
		class += " has-text-align-" + a
	}
	class = join(class, classed(n, attrs))
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("quote", attrs)
	w.raw(`<blockquote class="` + class + `"` + id + `>`)
	w.open("paragraph", nil)
	w.raw(`<p>` + richText(n) + `</p>`)
	w.close("paragraph")
	if c := n.Prop("cite"); c != "" {
		w.raw(`<cite>` + esc(c) + `</cite>`)
	}
	w.raw(`</blockquote>`)
	w.close("quote")
}

func (w *blockWriter) separator(n design.Node) {
	attrs := map[string]any{}
	class := "wp-block-separator has-alpha-channel-opacity"
	if n.DividerRecipe() {
		kind := n.Prop("dividerKind")
		// Keep authored center content in ordinary editable blocks if the
		// destination cannot express the decorative composition.
		switch kind {
		case "text":
			w.node(design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": n.Prop("dividerText")}})
		case "icon":
			w.node(design.Node{Type: design.NodeIcon, Props: map[string]string{"name": n.Prop("dividerIcon")}})
		case "image":
			w.node(design.Node{Type: design.NodeImage, Props: map[string]string{"src": n.Prop("dividerImage")}})
		}
		align := n.Prop("dividerAlign")
		if align == "" {
			align = "center"
		}
		extra := "studiora-divider divider-style-" + n.DividerStyle() + " divider-align-" + align
		attrs["className"] = extra
		class = join(class, extra)
	} else if s := n.Prop("style"); s != "" {
		attrs["className"] = "is-style-" + s
		class += " is-style-" + s
	}
	class = join(class, classed(n, attrs))
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("separator", attrs)
	w.raw(`<hr class="` + class + `"` + id + `/>`)
	w.close("separator")
}

func (w *blockWriter) video(n design.Node) {
	w.withAssets([]string{n.Prop("src"), n.Prop("poster")}, func(w *blockWriter, srcs []string) {
		attrs := map[string]any{}
		class := "wp-block-video"
		if ratio := consent.RatioClass(n.Prop("ratio")); ratio != "" {
			attrs["className"] = ratio
			class = join(class, ratio)
		}
		var a strings.Builder
		if n.Prop("autoplay") == "true" {
			attrs["autoplay"], attrs["muted"], attrs["playsInline"] = true, true, true
			a.WriteString(" autoplay")
		}
		a.WriteString(" controls")
		if n.Prop("loop") == "true" {
			attrs["loop"] = true
			a.WriteString(" loop")
		}
		if n.Prop("autoplay") == "true" {
			a.WriteString(" muted")
		}
		if srcs[1] != "" {
			attrs["poster"] = srcs[1]
			fmt.Fprintf(&a, ` poster="%s"`, esc(srcs[1]))
		}
		fmt.Fprintf(&a, ` src="%s"`, esc(srcs[0]))
		if n.Prop("autoplay") == "true" {
			a.WriteString(" playsinline")
		}
		class = join(class, classed(n, attrs))
		id := blockAnchor(n.Prop("anchor"), attrs)
		w.open("video", attrs)
		w.raw(`<figure class="` + class + `"` + id + `><video` + a.String() + `></video></figure>`)
		w.close("video")
	})
}

func (w *blockWriter) consentNode(n design.Node) {
	embed, issue := consent.ForNode(n)
	if issue != "" {
		return // Compatibility reports the authored field.
	}
	// Core Embed uses oEmbed before the visitor can consent. A registered
	// HTML block retains the inert markup in both the theme and live pages.
	w.open("html", nil)
	w.raw(embed.Markup(stylecss.Class(n), n.Prop("anchor"), "", true))
	w.close("html")
}

func (w *blockWriter) icon(n design.Node) {
	style := ""
	if s := n.Prop("size"); s != "" {
		style = ` style="font-size:` + esc(s) + `"`
	}
	class := join("studiora-icon", stylecss.Class(n))
	name, label := n.Prop("name"), n.Prop("label")
	render := func(writer *blockWriter, glyph string) {
		writer.open("html", nil)
		writer.raw(`<span class="` + class + `"` + style + anchorID(n.Prop("anchor")) + `>` + glyph + `</span>`)
		writer.close("html")
	}
	if design.LocalIcon(name) {
		w.withAssets([]string{name}, func(writer *blockWriter, srcs []string) {
			render(writer, `<img src="`+esc(srcs[0])+`" alt="`+esc(label)+`" style="width:1em;height:1em;object-fit:contain">`)
		})
		return
	}
	render(w, design.IconSVG(name, label))
}

func (w *blockWriter) table(n design.Node) { w.tableWithClass(n, "") }

func (w *blockWriter) tableWithClass(n design.Node, extra string) {
	attrs := map[string]any{"hasFixedLayout": false}
	classes := strings.TrimSpace(join(join(classed(n, attrs), stylecss.TableLinesClass(n)), extra))
	if classes != "" {
		attrs["className"] = classes
	}
	class := join("wp-block-table", classes)
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("table", attrs)
	w.raw(`<figure class="` + class + `"` + id + `><table>`)
	rows := n.Children
	header := n.Prop("header") == "true" && len(rows) > 0
	row := func(r design.Node, tag string) {
		w.raw("<tr>")
		for i, c := range r.Children {
			cellTag, attrs := tag, ""
			if al := c.Prop("align"); al != "" {
				attrs = ` class="has-text-align-` + al + `" data-align="` + al + `"`
			}
			if tag == "td" && i == 0 && n.Prop("rowHeaders") == "true" {
				cellTag, attrs = "th", attrs+` scope="row"`
			}
			w.raw("<" + cellTag + attrs + ">" + richText(c) + "</" + cellTag + ">")
		}
		w.raw("</tr>")
	}
	first := 0
	if header {
		w.raw("<thead>")
		row(rows[0], "th")
		w.raw("</thead>")
		first = 1
	}
	w.raw("<tbody>")
	for _, r := range rows[first:] {
		row(r, "td")
	}
	w.raw("</tbody></table>")
	if c := n.Prop("caption"); c != "" {
		w.raw(`<figcaption class="wp-element-caption">` + esc(c) + `</figcaption>`)
	}
	w.raw("</figure>")
	w.close("table")
}

// tableIssues reports styles on table rows and cells: core/table keeps no
// classes on them, so only the table itself can be styled.
func tableIssues(d *design.Document) []design.Issue {
	var out []design.Issue
	var visit func(string, []design.Node)
	visit = func(p string, ns []design.Node) {
		for i, n := range ns {
			np := fmt.Sprintf("%s/%d", p, i)
			if n.Type == design.NodeTableRow || n.Type == design.NodeTableCell {
				if anchor := n.Prop("anchor"); anchor != "" {
					out = append(out, design.Issue{Path: np, Message: fmt.Sprintf(
						"The anchor %q cannot be retained on WordPress table rows and cells. Put it on the table block.", anchor)})
				}
				for _, key := range design.SortedKeys(stylecss.Props(n)) {
					if key != "backgroundVideo" { // reported by styleIssues
						out = append(out, design.Issue{Path: np,
							Message: key + " is unavailable on WordPress table rows and cells (core tables keep no classes there); style the table instead."})
					}
				}
			}
			visit(np, n.Children)
		}
	}
	for _, p := range d.Parts {
		visit("part:"+p.ID, p.Nodes)
	}
	for _, t := range d.Templates {
		visit("template:"+t.ID, t.Nodes)
	}
	for _, p := range d.Pages {
		visit("page:"+p.ID, p.Nodes)
	}
	return out
}
