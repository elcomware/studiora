package design

import (
	"errors"
	"fmt"
	"html"
	"strings"
)

// Rich text (batch S3). A node's "rich" prop holds a small inline subset
// of HTML: <strong>, <em>, <code>, <a href>, <br> and the entities &amp;
// &lt; &gt; &quot; (or &#34;) &#39;. Nothing else, and no other attribute, is
// accepted. Targets never copy "rich" into their output: they parse it
// and write InlineHTML (or their own form of the tree), so a design can
// never smuggle markup into a site.
//
// "text" stays the plain version of the same words (InlinePlain), so a
// target or tool that ignores "rich" still shows the right text.

// Inline is one piece of rich text: text (Tag "") or an element.
type Inline struct {
	Tag      string   `json:"tag,omitempty"` // "", strong, em, code, a, br
	Text     string   `json:"text,omitempty"`
	Href     string   `json:"href,omitempty"`
	Children []Inline `json:"children,omitempty"`
}

var inlineTags = map[string]bool{"strong": true, "em": true, "code": true, "a": true, "br": true}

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
		tag  string
		href string
		kids []Inline
	}
	stack := []frame{{}}
	top := func() *frame { return &stack[len(stack)-1] }
	var text strings.Builder
	flush := func() {
		if text.Len() > 0 {
			top().kids = append(top().kids, Inline{Text: text.String()})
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
				if len(stack) == 1 || top().tag != name {
					return nil, inlineErr("unexpected </%s>", name)
				}
				f := stack[len(stack)-1]
				stack = stack[:len(stack)-1]
				top().kids = append(top().kids, Inline{Tag: f.tag, Href: f.href, Children: f.kids})
				continue
			}
			name, attrs, _ := strings.Cut(strings.TrimSuffix(strings.TrimSpace(tag), "/"), " ")
			name = strings.TrimSpace(name)
			attrs = strings.TrimSpace(attrs)
			if !inlineTags[name] {
				return nil, inlineErr("<%s> is not allowed; use strong, em, code, a or br", name)
			}
			if name == "br" {
				if attrs != "" {
					return nil, inlineErr("<br> takes no attributes")
				}
				top().kids = append(top().kids, Inline{Tag: "br"})
				continue
			}
			if strings.HasSuffix(strings.TrimSpace(tag), "/") {
				return nil, inlineErr("<%s/> must have content", name)
			}
			href := ""
			if name == "a" {
				for _, f := range stack {
					if f.tag == "a" {
						return nil, inlineErr("a link cannot contain a link")
					}
				}
				v, ok := strings.CutPrefix(attrs, `href="`)
				if !ok || !strings.HasSuffix(v, `"`) || strings.Count(v, `"`) != 1 {
					return nil, inlineErr(`a link needs exactly href="…"`)
				}
				href = html.UnescapeString(strings.TrimSuffix(v, `"`))
				if !SafeURL(href) {
					return nil, inlineErr("unsafe link %q", href)
				}
			} else if attrs != "" {
				return nil, inlineErr("<%s> takes no attributes", name)
			}
			stack = append(stack, frame{tag: name, href: href})
		case '>':
			return nil, inlineErr("write > as &gt;")
		default:
			text.WriteByte(s[i])
			i++
		}
	}
	flush()
	if len(stack) > 1 {
		return nil, inlineErr("<%s> is not closed", top().tag)
	}
	return stack[0].kids, nil
}

// InlineHTML writes the tree as canonical, escaped HTML.
func InlineHTML(nodes []Inline) string {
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
