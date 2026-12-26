package design

import (
	"encoding/json"
	"errors"
	"io/fs"
	"strings"
	"testing"

	"studiora/starters"
)

func load(t *testing.T, name string) Document {
	t.Helper()
	raw, err := fs.ReadFile(starters.Designs, "designs/"+name+".json")
	if err != nil {
		t.Fatal(err)
	}
	var d Document
	if err := json.Unmarshal(raw, &d); err != nil {
		t.Fatal(err)
	}
	return d
}

func issues(t *testing.T, d Document) []string {
	t.Helper()
	err := d.Validate()
	if err == nil {
		return nil
	}
	var ve *ValidationError
	if !errors.As(err, &ve) {
		t.Fatalf("not a ValidationError: %v", err)
	}
	var out []string
	for _, i := range ve.Issues {
		out = append(out, i.Error())
	}
	return out
}

func TestStartersAreValid(t *testing.T) {
	for _, name := range []string{"blank", "simple"} {
		if got := issues(t, load(t, name)); got != nil {
			t.Fatalf("%s: %v", name, got)
		}
	}
}

func expectIssue(t *testing.T, d Document, want string) {
	t.Helper()
	for _, i := range issues(t, d) {
		if strings.Contains(i, want) {
			return
		}
	}
	t.Fatalf("expected an issue containing %q, got %v", want, issues(t, d))
}

func TestValidateCatchesBrokenReferencesAndUnsafeValues(t *testing.T) {
	cases := map[string]struct {
		mut  func(*Document)
		want string
	}{
		"unknown part":      {func(d *Document) { d.Templates[0].Nodes[0].Props["ref"] = "nope" }, `unknown part "nope"`},
		"unknown menu":      {func(d *Document) { d.Parts[0].Nodes[0].Children[1].Props["menu"] = "x" }, `unknown menu "x"`},
		"unknown colour":    {func(d *Document) { d.Parts[1].Nodes[0].Props["background"] = "pink" }, `unknown colour "pink"`},
		"bad hex":           {func(d *Document) { d.Tokens.Colors[0].Value = "red" }, "#rrggbb"},
		"css injection":     {func(d *Document) { d.Tokens.Fonts[0].Stack = "x;}body{display:none" }, "plain CSS"},
		"bad length":        {func(d *Document) { d.Tokens.ContentWidth = "wide" }, "CSS length"},
		"javascript url":    {func(d *Document) { d.Menus[0].Items[0] = MenuItem{Label: "x", URL: "javascript:alert(1)"} }, "unsafe URL"},
		"protocol-relative": {func(d *Document) { d.Menus[0].Items[0] = MenuItem{Label: "x", URL: "//evil.example"} }, "unsafe URL"},
		"unknown page":      {func(d *Document) { d.Menus[0].Items[0].Page = "gone" }, `unknown page "gone"`},
		"page and url":      {func(d *Document) { d.Menus[0].Items[0].URL = "https://x.example" }, "not both"},
		"template node in page": {func(d *Document) {
			d.Pages[1].Nodes = append(d.Pages[1].Nodes, Node{Type: NodeContent})
		}, "only be used in templates"},
		"two homes":    {func(d *Document) { d.Pages[1].Home = true }, "only one page"},
		"dup slug":     {func(d *Document) { d.Pages[1].Slug = "home" }, "duplicate id"},
		"no index":     {func(d *Document) { d.Templates[0].ID = "other" }, `"index" template`},
		"two slots":    {func(d *Document) { d.Templates[0].Nodes = append(d.Templates[0].Nodes, Node{Type: NodeContent}) }, "at most one content slot"},
		"unknown type": {func(d *Document) { d.Pages[1].Nodes[0].Type = "carousel" }, `unknown node type "carousel"`},
		"leaf children": {func(d *Document) {
			d.Pages[1].Nodes[0].Children = []Node{{Type: NodeSpacer, Props: map[string]string{"height": "1rem"}}}
		}, "cannot have children"},
		"bad enum":      {func(d *Document) { d.Templates[2].Nodes[1].Children[0].Props["level"] = "9" }, "not a valid level"},
		"columns child": {func(d *Document) { d.Pages[0].Nodes[0].Children[0].Type = NodeGroup }, "only contain column"},
		"newer schema":  {func(d *Document) { d.Schema = MaxReadableSchemaVersion + 1 }, "unsupported schema"},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			d := load(t, "simple")
			tc.mut(&d)
			expectIssue(t, d, tc.want)
		})
	}
}

func TestMenuSectionValidation(t *testing.T) {
	d := load(t, "simple")
	item := &d.Menus[0].Items[0]
	item.Anchor = "no-longer-present"
	if err := d.Validate(); err != nil {
		t.Fatalf("moving or removing a section must not make the site uneditable: %v", err)
	}
	item.Anchor = "#bad"
	expectIssue(t, d, "section anchor must be a slug")
	item.Anchor, item.Page, item.URL = "present", "", "#present"
	expectIssue(t, d, "a section anchor requires a page destination")
	item.Page = "home"
	expectIssue(t, d, "not both")
}

func TestSafeURL(t *testing.T) {
	for _, u := range []string{"https://a.example", "/about/", "#top", "mailto:a@b.c", "tel:+1"} {
		if !SafeURL(u) {
			t.Errorf("%s should be safe", u)
		}
	}
	for _, u := range []string{"", "javascript:x", "JavaScript:x", "data:text/html,x", "//evil", "vbscript:x", "about"} {
		if SafeURL(u) {
			t.Errorf("%s should be unsafe", u)
		}
	}
}

func TestLookups(t *testing.T) {
	d := load(t, "simple")
	home, ok := d.Home()
	if !ok || home.ID != "home" {
		t.Fatal("home")
	}
	if d.TemplateFor(home).ID != "front-page" {
		t.Fatal("home uses front-page")
	}
	about, _ := d.Page("about")
	if d.TemplateFor(about).ID != "page" {
		t.Fatal("pages use page")
	}
	b := load(t, "blank")
	bh, _ := b.Home()
	if b.TemplateFor(bh).ID != "page" {
		t.Fatal("blank home falls back to page")
	}
}

// Issue paths must match the data-studiora paths targets emit, so Studio
// can select the node an issue is about.
func TestIssuePathsMatchPreviewPaths(t *testing.T) {
	d := load(t, "blank")
	d.Pages[0].Nodes = []Node{{Type: NodeGroup, Children: []Node{
		{Type: NodeParagraph}, {Type: NodeHeading},
	}}}
	err := d.Validate()
	var verr *ValidationError
	if !errors.As(err, &verr) || len(verr.Issues) != 1 || verr.Issues[0].Path != "page:"+d.Pages[0].ID+"/0/1" {
		t.Fatalf("issues = %v", err)
	}
}

func TestMenuItemKnowsWhetherItsSubmenuLeadsToItsPage(t *testing.T) {
	contact := MenuItem{Label: "Contact", Page: "contact", Items: []MenuItem{{Label: "Write", Page: "contact", Anchor: "write"}}}
	if !contact.InSubmenu() {
		t.Error("a link to a section of the page leads to the page")
	}
	contact.Items[0].Page = "write"
	if contact.InSubmenu() {
		t.Error("another page is not the item's own")
	}
}
