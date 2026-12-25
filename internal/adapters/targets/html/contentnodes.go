package html

import (
	"fmt"
	"strings"

	"studiora/internal/adapters/targets/consent"
	"studiora/internal/adapters/targets/slideshow"
	"studiora/internal/adapters/targets/stylecss"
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
		if n.Prop("reversed") == "true" {
			start = " reversed"
		}
		if numberStyle := stylecss.ListNumberStyle(n); numberStyle != "" {
			start += ` style="list-style-type:` + esc(numberStyle) + `"`
		}
		if s := n.Prop("start"); s != "" && (s != "1" || n.Prop("reversed") == "true") {
			start += ` start="` + esc(s) + `"`
		}
	}
	visitors, visitorAttrs := r.visitorList(n)
	r.w("<%s%s%s%s%s>", tag, classAttr("list", sc, stylecss.ListMarkerClass(n), stylecss.ListMarkerAppearanceClass(n, r.doc.Tokens), stylecss.ListColumnsClass(n), stylecss.ListInlineClass(n), stylecss.StepListClass(n)), start, m, visitorAttrs)
	for i, c := range n.Children {
		if design.SectionSampleCopy(c) && !r.src.Preview {
			continue
		}
		at := fmt.Sprintf("%s/%d", np, i)
		r.w("<li%s%s%s>", classAttr(styleClass(c), stylecss.ListItemMarkerClass(n, c), stylecss.FeatureStateClass(n, c)), r.nodeAttrs(at, c), visitorListItemAttrs(c, visitors))
		if n.FeatureListActive() {
			if label := c.FeatureStatusText(r.doc.PageLanguage(r.pageCur)); label != "" {
				r.w("<strong>%s</strong>: ", esc(label))
			}
		}
		if r.src.Preview {
			r.w("<span data-studiora-list-copy>%s</span>", richText(c))
		} else {
			r.w("%s", richText(c))
		}
		if details, ok := c.ListItemDetails(); ok {
			r.richListItem(details)
		}
		if len(c.Children) > 0 {
			r.nodes(at, c.Children)
		}
		r.w("</li>")
	}
	r.w("</%s>", tag)
}

func (r *renderer) richListItem(d design.ListItemDetails) {
	r.w(`<div class="studiora-rich-list-item">`)
	if d.Summary != "" {
		r.w("<p%s>%s</p>", r.writable("richItemSummary"), esc(d.Summary))
	}
	if d.Badge != "" {
		r.w(`<p class="studiora-rich-list-badge"><strong%s>%s</strong></p>`, r.writable("richItemBadge"), esc(d.Badge))
	}
	if d.Image != "" {
		r.w(`<img src="%s" alt="%s"%s>`, esc(r.assetSrc(d.Image)), esc(d.Alt), r.imageAttrs(d.Image, r.lazyImages))
	}
	if d.ActionLabel != "" {
		r.w(`<div class="buttons"><a class="button is-outline" href="%s"%s>%s</a></div>`, esc(d.Link), r.writable("richItemAction"), esc(d.ActionLabel))
	}
	r.w("</div>")
}

func (r *renderer) quote(n design.Node, m, sc string) {
	r.w("<blockquote%s%s><p%s>%s</p>", classAttr("quote", alignClass(n), sc), m, r.writable("text"), richText(n))
	if c := n.Prop("cite"); c != "" {
		r.w("<cite%s>%s</cite>", r.writable("cite"), esc(c))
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
	r.w("<figure%s%s><video src=\"%s\"%s></video></figure>", classAttr("video", sc, consent.RatioClass(n.Prop("ratio"))), m, esc(r.assetSrc(n.Prop("src"))), attrs.String())
}

func (r *renderer) embed(owner string, n design.Node, attrs, style string) {
	placeholder, invalid := consent.ForNode(n)
	if invalid != "" {
		label := n.Prop("label")
		if n.Type == design.NodeEmbed {
			label = n.Prop("title")
		}
		r.w("<div%s%s>%s</div>", classAttr(style), attrs, esc(label))
		return
	}
	interactive := !r.src.Preview
	if interactive {
		r.hasConsent = true
		owner = ""
	}
	r.b.WriteString(placeholder.Markup(style, r.nodeAnchor(n), owner, interactive))
}

func (r *renderer) icon(n design.Node, m, sc string) {
	style := ""
	if s := n.Prop("size"); s != "" {
		style = styleAttr([]string{"font-size:" + s})
	}
	name, label := n.Prop("name"), n.Prop("label")
	body := design.IconSVG(name, label)
	if design.LocalIcon(name) {
		body = fmt.Sprintf(`<img src="%s" alt="%s" style="width:1em;height:1em;object-fit:contain"%s>`, esc(r.assetSrc(name)), esc(label), r.imageAttrs(name, r.lazyImages))
	}
	r.w("<span%s%s%s>%s</span>", classAttr("icon", sc), style, m, body)
}

func (r *renderer) table(np string, n design.Node, m, sc, video string) {
	r.tableMarkup(np, n, m, sc, video, false)
}

func (r *renderer) pricing(p design.PricingComparison) {
	name := r.reserveID("studiora-pricing-period")
	r.w(`<div class="studiora-pricing"><fieldset class="pricing-billing" hidden><legend>%s</legend><label><input type="radio" name="%s" value="monthly" checked> %s</label><label><input type="radio" name="%s" value="yearly"> %s</label></fieldset>`,
		esc(p.BillingLabel), esc(name), esc(p.MonthlyLabel), esc(name), esc(p.YearlyLabel))
	r.tableMarkup("", p.Table(), "", "", "", true)
	r.w("</div>")
}

func (r *renderer) tableMarkup(np string, n design.Node, m, sc, video string, pricing bool) {
	r.w("<figure%s%s><table>", classAttr("table", sc, stylecss.TableLinesClass(n), backgroundVideoClass(video)), m)
	if c := n.Prop("caption"); c != "" {
		marker := ""
		if !pricing {
			marker = r.writable("caption")
		}
		r.w("<caption%s>%s</caption>", marker, esc(c))
	}
	rows := n.Children
	header := n.Prop("header") == "true" && len(rows) > 0
	row := func(i int, cellTag string) {
		rp := fmt.Sprintf("%s/%d", np, i)
		attrs, extraClass := "", ""
		if pricing {
			if i == 1 {
				extraClass = "pricing-monthly"
			} else if i == 2 {
				extraClass = "pricing-yearly"
			}
		} else {
			attrs = r.nodeAttrs(rp, rows[i])
		}
		r.w("<tr%s%s>", classAttr(styleClass(rows[i]), extraClass), attrs)
		for j, c := range rows[i].Children {
			tag, scope := cellTag, ""
			if tag == "th" {
				scope = ` scope="col"`
			} else if j == 0 && n.Prop("rowHeaders") == "true" {
				tag, scope = "th", ` scope="row"`
			}
			attrs := ""
			if !pricing {
				attrs = r.nodeAttrs(fmt.Sprintf("%s/%d", rp, j), c) + r.writable("text")
			}
			r.w("<%s%s%s%s>%s</%s>", tag, classAttr(alignClass(c), styleClass(c)), scope, attrs, richText(c), tag)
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
	count := len(n.Children)
	_, arrows, indicators := n.SlideshowNavigation()
	previous, next := "‹", "›"
	previousName, nextName := "Previous slide", "Next slide"
	if arrows == "arrow" {
		previous, next = "←", "→"
	}
	if arrows == "words" {
		previous, next = slideshow.Words(r.doc.PageLanguage(r.pageCur))
		previousName, nextName = previous, next
	}
	// Beside other slides, a slide's own arrows would repeat across the row;
	// it scrolls without script, and the canvas shows the script's pair.
	several := n.ShowsSeveralSlides()
	hasArrows := count > 1 && n.Prop("arrows") != "hide" && arrows != "none"
	ids := make([]string, count)
	for i, slide := range n.Children {
		ids[i] = r.nodeAnchor(slide)
		if ids[i] == "" {
			ids[i] = r.reserveID(fmt.Sprintf("slideshow-%d-%d", r.shows, i+1))
		}
	}
	// The strip takes keyboard focus, so arrow keys scroll it without script.
	r.w("<div%s role=\"region\" aria-roledescription=\"carousel\" aria-label=\"Slideshow\"%s>\n<div class=\"slides\" tabindex=\"0\">\n",
		classAttr(append(slideshow.Classes(n), sc, backgroundVideoClass(video))...), m)
	for i, c := range n.Children {
		slideVideo := r.backgroundVideoSource(c.Prop("backgroundVideo"))
		r.w("<div%s id=\"%s\" role=\"group\" aria-roledescription=\"slide\" aria-label=\"%d of %d\"%s>\n",
			classAttr("slide", styleClass(c), backgroundVideoClass(slideVideo)), esc(ids[i]), i+1, count, r.mark(fmt.Sprintf("%s/%d", np, i)))
		r.nodes(fmt.Sprintf("%s/%d", np, i), c.Children)
		if hasArrows && !several {
			// Without script each slide links to its own neighbours, so
			// Previous and Next are right on every slide. A slideshow that
			// stops at its ends has no way past them.
			loop := n.Prop("loop") != "false"
			if loop || i > 0 {
				r.w("<a class=\"slideshow-arrow slideshow-prev\" href=\"#%s\" aria-label=\"%s\"><span aria-hidden=\"true\">%s</span></a>", esc(ids[(i+count-1)%count]), previousName, previous)
			}
			if loop || i < count-1 {
				r.w("<a class=\"slideshow-arrow slideshow-next\" href=\"#%s\" aria-label=\"%s\"><span aria-hidden=\"true\">%s</span></a>\n", esc(ids[(i+1)%count]), nextName, next)
			}
		}
		r.writeBackgroundVideo(slideVideo)
		r.w("</div>\n")
	}
	r.w("</div>")
	if hasArrows && several && r.src.Preview {
		r.w("<span class=\"slideshow-arrow slideshow-prev\" aria-hidden=\"true\"><span>%s</span></span><span class=\"slideshow-arrow slideshow-next\" aria-hidden=\"true\"><span>%s</span></span>", previous, next)
	}
	if indicators == "fraction" {
		// The counter needs the script to follow the slides; the canvas,
		// which has none, shows how it will look.
		if count > 1 && r.src.Preview && n.Prop("dots") != "hide" {
			r.w("<p class=\"slideshow-count\"><span>1 / %d</span></p>", count)
		}
	} else if count > 1 && n.Prop("dots") != "hide" && indicators != "none" {
		r.w("<ol class=\"slideshow-dots\">")
		for i, id := range ids {
			r.w("<li><a href=\"#%s\" aria-label=\"Slide %d\">", esc(id), i+1)
			if indicators == "numbers" {
				r.w("<span aria-hidden=\"true\">%d</span>", i+1)
			}
			r.w("</a></li>")
		}
		r.w("</ol>")
	}
	r.writeBackgroundVideo(video)
	r.w("</div>")
}
