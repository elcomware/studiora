package html

import (
	"fmt"
	"strings"

	"studiora/internal/adapters/targets/slideshow"
	"studiora/internal/domain/design"
)

// Schema batch S3: lists, quote, separator, video, icon, table, and rich
// text. rich is never copied into output: it is parsed (design.ParseInline)
// and written again from the tree, so only the allowed inline tags exist.

// text is a node's words as HTML: its rich text when present and valid,
// otherwise its plain text, escaped.
func richText(n design.Node) string {
	if rich := n.Prop("rich"); rich != "" {
		if tree, err := design.ParseInline(rich); err == nil {
			return design.InlineHTML(tree)
		}
	}
	return esc(n.Prop("text"))
}

func (r *renderer) list(np string, n design.Node, m, sc string) {
	tag, start := "ul", ""
	if n.Prop("ordered") == "true" {
		tag = "ol"
		if s := n.Prop("start"); s != "" && s != "1" {
			start = ` start="` + esc(s) + `"`
		}
	}
	r.w("<%s%s%s%s>", tag, classAttr("list", sc), start, m)
	for i, c := range n.Children {
		r.w("<li%s%s>%s</li>", classAttr(styleClass(c)), r.mark(fmt.Sprintf("%s/%d", np, i)), richText(c))
	}
	r.w("</%s>", tag)
}

func (r *renderer) quote(n design.Node, m, sc string) {
	r.w("<blockquote%s%s><p>%s</p>", classAttr("quote", alignClass(n), sc), m, richText(n))
	if c := n.Prop("cite"); c != "" {
		r.w("<cite>%s</cite>", esc(c))
	}
	r.w("</blockquote>")
}

func (r *renderer) separator(n design.Node, m, sc string) {
	style := ""
	if s := n.Prop("style"); s != "" {
		style = "is-style-" + s
	}
	r.w("<hr%s%s>", classAttr("separator", style, sc), m)
}

func (r *renderer) video(n design.Node, m, sc string) {
	var attrs strings.Builder
	attrs.WriteString(" controls")
	if p := n.Prop("poster"); p != "" {
		fmt.Fprintf(&attrs, ` poster="%s"`, esc(r.assetSrc(p)))
	}
	if n.Prop("loop") == "true" {
		attrs.WriteString(" loop")
	}
	if n.Prop("autoplay") == "true" {
		// Browsers only autoplay muted video, and the contract says so.
		attrs.WriteString(" autoplay muted playsinline")
	}
	r.w("<figure%s%s><video src=\"%s\"%s></video></figure>", classAttr("video", sc), m, esc(r.assetSrc(n.Prop("src"))), attrs.String())
}

func (r *renderer) icon(n design.Node, m, sc string) {
	style := ""
	if s := n.Prop("size"); s != "" {
		style = styleAttr([]string{"font-size:" + s})
	}
	r.w("<span%s%s%s>%s</span>", classAttr("icon", sc), style, m, design.IconSVG(n.Prop("name"), n.Prop("label")))
}

func (r *renderer) table(np string, n design.Node, m, sc, video string) {
	r.w("<figure%s%s><table>", classAttr("table", sc, backgroundVideoClass(video)), m)
	if c := n.Prop("caption"); c != "" {
		r.w("<caption>%s</caption>", esc(c))
	}
	rows := n.Children
	header := n.Prop("header") == "true" && len(rows) > 0
	row := func(i int, cellTag string) {
		rp := fmt.Sprintf("%s/%d", np, i)
		r.w("<tr%s%s>", classAttr(styleClass(rows[i])), r.mark(rp))
		for j, c := range rows[i].Children {
			scope := ""
			if cellTag == "th" {
				scope = ` scope="col"`
			}
			r.w("<%s%s%s%s>%s</%s>", cellTag, classAttr(alignClass(c), styleClass(c)), scope, r.mark(fmt.Sprintf("%s/%d", rp, j)), richText(c), cellTag)
		}
		r.w("</tr>")
	}
	first := 0
	if header {
		r.w("<thead>")
		row(0, "th")
		r.w("</thead>")
		first = 1
	}
	r.w("<tbody>")
	for i := first; i < len(rows); i++ {
		row(i, "td")
	}
	r.w("</tbody></table>")
	r.writeBackgroundVideo(video)
	r.w("</figure>")
}

// slideshow writes the slides in a scroll-snap row with arrows and dots as
// plain links, which work without script; studiora-slideshow.js adds
// motion where script runs (ADR 0013).
func (r *renderer) slideshow(np string, n design.Node, m, sc, video string) {
	r.shows++
	id := fmt.Sprintf("slideshow-%d", r.shows)
	count := len(n.Children)
	// The strip takes keyboard focus, so arrow keys scroll it without script.
	r.w("<div%s role=\"region\" aria-roledescription=\"carousel\" aria-label=\"Slideshow\"%s>\n<div class=\"slides\" tabindex=\"0\">\n",
		classAttr(append(slideshow.Classes(n), sc, backgroundVideoClass(video))...), m)
	for i, c := range n.Children {
		slideVideo := r.backgroundVideoSource(c.Prop("backgroundVideo"))
		r.w("<div%s id=\"%s-%d\" role=\"group\" aria-roledescription=\"slide\" aria-label=\"%d of %d\"%s>\n",
			classAttr("slide", styleClass(c), backgroundVideoClass(slideVideo)), id, i+1, i+1, count, r.mark(fmt.Sprintf("%s/%d", np, i)))
		r.nodes(fmt.Sprintf("%s/%d", np, i), c.Children)
		if count > 1 {
			// Without script each slide links to its own neighbours, so
			// Previous and Next are right on every slide.
			r.w("<a class=\"slideshow-arrow slideshow-prev\" href=\"#%s-%d\" aria-label=\"Previous slide\">‹</a>", id, (i+count-1)%count+1)
			r.w("<a class=\"slideshow-arrow slideshow-next\" href=\"#%s-%d\" aria-label=\"Next slide\">›</a>\n", id, (i+1)%count+1)
		}
		r.writeBackgroundVideo(slideVideo)
		r.w("</div>\n")
	}
	r.w("</div>")
	if count > 1 {
		r.w("<ol class=\"slideshow-dots\">")
		for i := 1; i <= count; i++ {
			r.w("<li><a href=\"#%s-%d\" aria-label=\"Slide %d\"></a></li>", id, i, i)
		}
		r.w("</ol>")
	}
	r.writeBackgroundVideo(video)
	r.w("</div>")
}
