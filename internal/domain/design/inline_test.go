package design

import (
	"errors"
	"reflect"
	"strings"
	"testing"
)

func TestParseInlineRoundTrip(t *testing.T) {
	for _, c := range []struct{ in, html, plain string }{
		{"plain words", "plain words", "plain words"},
		{"Fish &amp; chips &lt;3", "Fish &amp; chips &lt;3", "Fish & chips <3"},
		{"<strong>Bold</strong> and <em>soft</em>", "<strong>Bold</strong> and <em>soft</em>", "Bold and soft"},
		{`Call <a href="tel:+441234">us</a>`, `Call <a href="tel:+441234">us</a>`, "Call us"},
		{`<a href="/menu?a=1&amp;b=2"><strong>Menu</strong></a>`, `<a href="/menu?a=1&amp;b=2"><strong>Menu</strong></a>`, "Menu"},
		{"one<br>two<br/>three<br />", "one<br>two<br>three<br>", "one\ntwo\nthree\n"},
		{"<code>x &gt; y</code>", "<code>x &gt; y</code>", "x > y"},
		{"it&#39;s &quot;fine&quot;", "it&#39;s &#34;fine&#34;", `it's "fine"`},
		{"", "", ""},
		// S6: underline, strike, sub and superscript, highlight, colour.
		{"<u>under</u> <s>old</s> H<sub>2</sub>O x<sup>2</sup> <mark>key</mark>", "<u>under</u> <s>old</s> H<sub>2</sub>O x<sup>2</sup> <mark>key</mark>", "under old H2O x2 key"},
		{`<span data-color="accent">red <strong>bold</strong></span>`, `<span class="has-inline-color has-accent-color">red <strong>bold</strong></span>`, "red bold"},
	} {
		tree, err := ParseInline(c.in)
		if err != nil {
			t.Errorf("%q: %v", c.in, err)
			continue
		}
		if got := InlineHTML(tree); got != c.html {
			t.Errorf("%q: html %q, want %q", c.in, got, c.html)
		}
		if got := InlinePlain(tree); got != c.plain {
			t.Errorf("%q: plain %q, want %q", c.in, got, c.plain)
		}
		// The canonical rich form parses back to the very same tree. (This
		// replaces re-parsing InlineHTML, which since S6 writes colour as
		// site classes; comparing trees is the stricter check.)
		again, err := ParseInline(InlineRich(tree))
		if err != nil || !reflect.DeepEqual(again, tree) {
			t.Errorf("%q: canonical form does not round-trip: %v (%q)", c.in, err, InlineRich(tree))
		}
	}
}

func TestParseInlineRefuses(t *testing.T) {
	for _, c := range []struct{ in, want string }{
		{"<script>alert(1)</script>", "<script> is not allowed"},
		{"<img src=x onerror=alert(1)>", "<img> is not allowed"},
		{`<a href="javascript:alert(1)">x</a>`, "unsafe link"},
		{`<a href="https://a.b" onclick="x()">x</a>`, `exactly href`},
		{`<a href='https://a.b'>x</a>`, `exactly href`},
		{`<a href="https://a.b"><a href="https://c.d">x</a></a>`, "cannot contain a link"},
		{`<strong class="x">x</strong>`, "takes no attributes"},
		{"<strong>open", "<strong> is not closed"},
		{"<em>x</strong>", "unexpected </strong>"},
		{"close</em>", "unexpected </em>"},
		{"a < b", "write < as &lt;"},
		{"a > b", "write > as &gt;"},
		{"Fish & chips", "write & as &amp;"},
		{"&nbsp;", "unknown entity &nbsp;"},
		{"<strong/>", "must have content"},
		{`<br class="x">`, "takes no attributes"},
		{"<STRONG>x</STRONG>", "<STRONG> is not allowed"},
		{`<span>x</span>`, `a span needs data-color`},
		{`<span data-color="Red">x</span>`, `a span needs data-color`},
		{`<span data-color="a" style="x">x</span>`, `a span needs data-color`},
		{`<span style="color:red">x</span>`, `a span needs data-color`},
		{`<u class="x">x</u>`, "takes no attributes"},
		{"<font>x</font>", "<font> is not allowed"},
	} {
		_, err := ParseInline(c.in)
		if err == nil || !errors.Is(err, ErrInline) || !strings.Contains(err.Error(), c.want) {
			t.Errorf("%q: err %v, want %q", c.in, err, c.want)
		}
	}
}

// S6: a colour span must name a colour of the design, and its words count
// as text like any other.
func TestRichTextColours(t *testing.T) {
	d := load(t, "simple")
	slug := d.Tokens.Colors[0].Slug
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeParagraph, Props: map[string]string{
		"text": "Hot bread", "rich": `<span data-color="` + slug + `">Hot</span> <u>bread</u>`,
	}})
	if errs := issues(t, d); len(errs) != 0 {
		t.Fatalf("valid colour refused: %v", errs)
	}
	d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1].Props["rich"] = `<span data-color="nope">Hot</span> bread`
	expectIssue(t, d, `rich text uses unknown colour "nope"`)
}
