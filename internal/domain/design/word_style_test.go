package design

import (
	"strings"
	"testing"
)

func TestWordStylesRoundTripAndNeedSchema28(t *testing.T) {
	d := load(t, "simple")
	font, size := d.Tokens.Fonts[0].Slug, d.Tokens.FontSizes[0].Slug
	rich := `Plain <span data-font="` + font + `" data-size="` + size + `" data-weight="400"><em>words</em></span>`
	tree, err := ParseInline(rich)
	if err != nil || InlineRich(tree) != rich {
		t.Fatalf("round trip: %v, %s", err, InlineRich(tree))
	}
	if got, want := InlineHTML(tree), `<span class="has-`+font+`-font-family has-`+size+`-font-size" style="font-weight:400"><em>`; !strings.Contains(got, want) {
		t.Errorf("site markup %s", got)
	}
	for _, bad := range []string{
		`<span data-weight="450">x</span>`, `<span data-weight="400" data-font="a">x</span>`,
		`<span data-font="a"data-weight="400">x</span>`, `<span data-font="a" onclick="x">x</span>`, `<span data-font="a;b">x</span>`,
	} {
		if _, err := ParseInline(bad); err == nil {
			t.Errorf("accepted %s", bad)
		}
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeHeading, Props: map[string]string{"text": "Plain words", "rich": rich}})
	d.Schema = SchemaVersion
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "schema 28") {
		t.Errorf("an older schema accepted word styles: %v", err)
	}
	d = d.ForWrite()
	if err := d.Validate(); err != nil || !d.UsesWordStyles() {
		t.Error(err)
	}
	d.Tokens.FontSizes = d.Tokens.FontSizes[1:]
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "unknown text size") {
		t.Errorf("a missing size was accepted: %v", err)
	}
}
