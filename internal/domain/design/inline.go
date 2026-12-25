package design

import (
	"errors"
	"fmt"
	"html"
	"regexp"
	"strings"
)

// Rich text (batch S3, extended in S6). A node's "rich" prop holds a small
// inline subset of HTML: <strong>, <em>, <code>, <a href>, <br>; since S6
// also <u>, <s>, <sub>, <sup>, <mark> and <span data-color="slug"> (a
// tokens.colors slug). Since schema 28 a span may also carry data-font and
// data-size (tokens.fonts and tokens.fontSizes slugs) and data-weight
// (100 to 900), in that order after data-color; and the entities &amp;
// &lt; &gt; &quot; (or &#34;) &#39;. Nothing else, and no other attribute, is
// accepted. Targets never copy "rich" into their output: they parse it
// and write InlineHTML (or their own form of the tree), so a design can
// never smuggle markup into a site.
//
// "text" stays the plain version of the same words (InlinePlain), so a
// target or tool that ignores "rich" still shows the right text.

// Inline is one piece of rich text: text (Tag "") or an element.
type Inline struct {
	Tag      string   `json:"tag,omitempty"` // "", strong, em, code, a, br; S6: u, s, sub, sup, mark, span
	Text     string   `json:"text,omitempty"`
	Href     string   `json:"href,omitempty"`
	Color    string   `json:"color,omitempty"`  // span: a tokens.colors slug (S6)
	Font     string   `json:"font,omitempty"`   // span: a tokens.fonts slug (schema 28)
	Size     string   `json:"size,omitempty"`   // span: a tokens.fontSizes slug (schema 28)
	Weight   string   `json:"weight,omitempty"` // span: 100 to 900 (schema 28)
	Children []Inline `json:"children,omitempty"`
}

var inlineTags = map[string]bool{
	"strong": true, "em": true, "code": true, "a": true, "br": true,
	// S6 (R18): underline, strike, subscript, superscript, highlight, colour.
	"u": true, "s": true, "sub": true, "sup": true, "mark": true, "span": true,
}

var inlineSpanRe = func() *regexp.Regexp {
	slug := func(name string) string { return `(?: data-` + name + `="([a-z0-9][a-z0-9-]*)")?` }
	return regexp.MustCompile("^" + slug("color") + slug("font") + slug("size") + `(?: data-weight="([1-9]00)")?$`)
}()

// ErrInline is wrapped by every rich-text parse error.
var ErrInline = errors.New("rich text")

func inlineErr(format string, a ...any) error {
	return fmt.Errorf("%w: %s", ErrInline, fmt.Sprintf(format, a...))
}

// ParseInline parses rich text into a tree, refusing anything outside the
// subset: unknown tags or attributes, unsafe links, links inside links,
// unbalanced tags and stray "<" or "&".
func ParseInline(s string) ([]Inline, error) {
	type frame struct {
		Inline
	}
	stack := []frame{{}}
	top := func() *frame { return &stack[len(stack)-1] }
	var text strings.Builder
	flush := func() {
		if text.Len() > 0 {
			top().Children = append(top().Children, Inline{Text: text.String()})
			text.Reset()
		}
	}
	for i := 0; i < len(s); {
		switch s[i] {
		case '&':
			end := strings.IndexByte(s[i:], ';')
			if end < 0 {
				return nil, inlineErr("write & as &amp;")
			}
			ent := s[i : i+end+1]
			dec, ok := map[string]string{"&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": `"`, "&#34;": `"`, "&#39;": "'"}[ent]
			if !ok {
				return nil, inlineErr("unknown entity %s", ent)
			}
			text.WriteString(dec)
			i += end + 1
		case '<':
			end := strings.IndexByte(s[i:], '>')
			if end < 0 {
				return nil, inlineErr("write < as &lt;")
			}
			tag := s[i+1 : i+end]
			i += end + 1
			flush()
			if strings.HasPrefix(tag, "/") {
				name := tag[1:]
				if len(stack) == 1 || top().Tag != name {
					return nil, inlineErr("unexpected </%s>", name)
				}
				f := stack[len(stack)-1]
				stack = stack[:len(stack)-1]
				top().Children = append(top().Children, f.Inline)
				continue
			}
			name, attrs, _ := strings.Cut(strings.TrimSuffix(strings.TrimSpace(tag), "/"), " ")
			name = strings.TrimSpace(name)
			attrs = strings.TrimSpace(attrs)
			if !inlineTags[name] {
				return nil, inlineErr("<%s> is not allowed; use strong, em, code, a, br, u, s, sub, sup, mark or span", name)
			}
			if name == "br" {
				if attrs != "" {
					return nil, inlineErr("<br> takes no attributes")
				}
				top().Children = append(top().Children, Inline{Tag: "br"})
				continue
			}
			if strings.HasSuffix(strings.TrimSpace(tag), "/") {
				return nil, inlineErr("<%s/> must have content", name)
			}
			open := Inline{Tag: name}
			if name == "span" {
				m := inlineSpanRe.FindStringSubmatch(" " + attrs)
				if m == nil || attrs == "" {
					return nil, inlineErr(`a span needs data-color="<slug>", data-font="<slug>", data-size="<slug>" or data-weight="<100-900>", in that order`)
				}
				open.Color, open.Font, open.Size, open.Weight = m[1], m[2], m[3], m[4]
			} else if name == "a" {
				for _, f := range stack {
					if f.Tag == "a" {
						return nil, inlineErr("a link cannot contain a link")
					}
				}
				v, ok := strings.CutPrefix(attrs, `href="`)
				if !ok || !strings.HasSuffix(v, `"`) || strings.Count(v, `"`) != 1 {
					return nil, inlineErr(`a link needs exactly href="…"`)
				}
				href := html.UnescapeString(strings.TrimSuffix(v, `"`))
				if !SafeURL(href) {
					return nil, inlineErr("unsafe link %q", href)
				}
				open.Href = href
			} else if attrs != "" {
				return nil, inlineErr("<%s> takes no attributes", name)
			}
			stack = append(stack, frame{open})
		case '>':
			return nil, inlineErr("write > as &gt;")
		default:
			text.WriteByte(s[i])
			i++
		}
	}
	flush()
	if len(stack) > 1 {
		return nil, inlineErr("<%s> is not closed", top().Tag)
	}
	return stack[0].Children, nil
}

// InlineHTML writes the tree as escaped HTML for a site: what targets put
// in their output. A colour span becomes the colour preset classes every
// target styles. Everything else is written as InlineRich writes it.
func InlineHTML(nodes []Inline) string { return inlineWrite(nodes, true) }

// InlineRich writes the tree in the canonical form of the "rich" prop; it
// parses back to the same tree.
func InlineRich(nodes []Inline) string { return inlineWrite(nodes, false) }

func inlineWrite(nodes []Inline, site bool) string {
	var b strings.Builder
	var walk func([]Inline)
	walk = func(ns []Inline) {
		for _, n := range ns {
			switch n.Tag {
			case "":
				b.WriteString(html.EscapeString(n.Text))
			case "br":
				b.WriteString("<br>")
			case "a":
				b.WriteString(`<a href="` + html.EscapeString(n.Href) + `">`)
				walk(n.Children)
				b.WriteString("</a>")
			case "span":
				if site {
					b.WriteString(inlineSpanSite(n))
				} else {
					b.WriteString(inlineSpanRich(n))
				}
				walk(n.Children)
				b.WriteString("</span>")
			default:
				b.WriteString("<" + n.Tag + ">")
				walk(n.Children)
				b.WriteString("</" + n.Tag + ">")
			}
		}
	}
	walk(nodes)
	return b.String()
}

// inlineSpanSite uses the preset classes every target styles.
func inlineSpanSite(n Inline) string {
	var classes []string
	if n.Color != "" {
		classes = append(classes, "has-inline-color", "has-"+n.Color+"-color")
	}
	if n.Font != "" {
		classes = append(classes, "has-"+n.Font+"-font-family")
	}
	if n.Size != "" {
		classes = append(classes, "has-"+n.Size+"-font-size")
	}
	out := "<span"
	if len(classes) != 0 {
		out += ` class="` + strings.Join(classes, " ") + `"`
	}
	if n.Weight != "" {
		out += ` style="font-weight:` + n.Weight + `"`
	}
	return out + ">"
}

func inlineSpanRich(n Inline) string {
	out := "<span"
	for _, attr := range [][2]string{{"color", n.Color}, {"font", n.Font}, {"size", n.Size}, {"weight", n.Weight}} {
		if attr[1] != "" {
			out += " data-" + attr[0] + `="` + attr[1] + `"`
		}
	}
	return out + ">"
}

// EachInline visits every piece of a tree.
func EachInline(nodes []Inline, visit func(Inline)) {
	for _, n := range nodes {
		visit(n)
		EachInline(n.Children, visit)
	}
}

// richUsesWordStyles reports a font, size or weight on some words, without
// parsing: escaped text can never hold a quote right after these names.
func richUsesWordStyles(rich string) bool {
	return strings.Contains(rich, ` data-font="`) || strings.Contains(rich, ` data-size="`) || strings.Contains(rich, ` data-weight="`)
}

// UsesWordStyles reports whether any text gives some words their own font,
// size or weight.
func (d Document) UsesWordStyles() bool {
	return d.anyDesignNode(func(n Node) bool { return richUsesWordStyles(n.Prop("rich")) }, false)
}

// InlinePlain returns the words of the tree: what "text" must hold. A
// line break is "\n".
func InlinePlain(nodes []Inline) string {
	var b strings.Builder
	var walk func([]Inline)
	walk = func(ns []Inline) {
		for _, n := range ns {
			if n.Tag == "br" {
				b.WriteByte('\n')
			}
			b.WriteString(n.Text)
			walk(n.Children)
		}
	}
	walk(nodes)
	return b.String()
}

// InlineColors lists the colour slugs a tree uses (S6 spans), so the
// validator can check each against tokens.colors.
func InlineColors(nodes []Inline) []string {
	var out []string
	var walk func([]Inline)
	walk = func(ns []Inline) {
		for _, n := range ns {
			if n.Color != "" {
				out = append(out, n.Color)
			}
			walk(n.Children)
		}
	}
	walk(nodes)
	return out
}
