package design

import (
	"testing"
	"time"
)

// s7 returns the S6b document with every S7 field set: a single template
// with post fields, an archive template with a grid of posts and
// pagination, breadcrumbs in the header, a mega menu, and the new element
// defaults.
func s7(t *testing.T) Document {
	d := s6b(t)
	d.Templates = append(d.Templates,
		Template{ID: "single", Name: "Post", Nodes: []Node{
			{Type: NodeBreadcrumbs, Props: map[string]string{"separator": "›", "home": "Start"}},
			{Type: NodePostTitle, Props: map[string]string{"level": "1"}},
			{Type: NodeGroup, Children: []Node{{Type: NodePostDate}, {Type: NodePostAuthor}, {Type: NodePostCategories}}},
			{Type: NodePostImage, Props: map[string]string{"ratio": "16:9"}},
			{Type: NodeContent},
		}},
		Template{ID: "archive", Name: "Posts", Nodes: []Node{
			{Type: NodePageTitle},
			{Type: NodePostList, Props: map[string]string{"count": "9", "layout": "grid", "columns": "3", "source": "current"}, Children: []Node{
				{Type: NodePostImage, Props: map[string]string{"link": "true"}},
				{Type: NodePostTitle, Props: map[string]string{"level": "2", "link": "true"}},
				{Type: NodePostExcerpt, Props: map[string]string{"words": "25"}},
				{Type: NodePostReadMore, Props: map[string]string{"text": "Read on"}},
			}},
			{Type: NodePagination, Props: map[string]string{"style": "numbers"}},
		}},
	)
	for i := range d.Parts {
		if d.Parts[i].Area == AreaHeader {
			d.Parts[i].Nodes = append(d.Parts[i].Nodes, Node{Type: NodeBreadcrumbs})
		}
	}
	color := d.Tokens.Colors[0].Slug
	for _, k := range []string{"widget", "widget-title", "post-title", "post-title:hover", "post-meta", "breadcrumbs", "pagination"} {
		d.Tokens.Elements[k] = map[string]string{"color": color}
	}
	return d
}

func TestS7DocumentIsValid(t *testing.T) {
	if got := issues(t, s7(t)); len(got) != 0 {
		t.Fatalf("valid S7 document refused: %v", got)
	}
}

func TestS7Refusals(t *testing.T) {
	tpl := func(d *Document, id string) *Template {
		for i := range d.Templates {
			if d.Templates[i].ID == id {
				return &d.Templates[i]
			}
		}
		t.Fatalf("no template %s", id)
		return nil
	}
	list := func(d *Document) *Node { return &tpl(d, "archive").Nodes[1] }
	for name, tc := range map[string]struct {
		mut  func(*Document)
		want string
	}{
		"post field outside a list": {func(d *Document) {
			a := tpl(d, "archive")
			a.Nodes = append(a.Nodes, Node{Type: NodePostTitle})
		}, "post-title goes inside a post-list, or in the single template"},
		"post field in a page": {func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodePostDate})
		}, "post-date can only be used in templates"},
		"post list in a page": {func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodePostList})
		}, "post-list can only be used in templates"},
		"nested lists":   {func(d *Document) { list(d).Children = append(list(d).Children, Node{Type: NodePostList}) }, "cannot be inside another post-list"},
		"count":          {func(d *Document) { list(d).Props["count"] = "0" }, "count must be a whole number from 1 to 50"},
		"layout":         {func(d *Document) { list(d).Props["layout"] = "masonry" }, `"masonry" is not a valid layout`},
		"excerpt words":  {func(d *Document) { list(d).Children[2].Props["words"] = "500" }, "words must be a whole number from 10 to 100"},
		"pagination":     {func(d *Document) { tpl(d, "archive").Nodes[2].Props["style"] = "infinite" }, `"infinite" is not a valid style`},
		"breadcrumbs":    {func(d *Document) { d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeBreadcrumbs}) }, "breadcrumbs belong in templates and parts"},
		"separator":      {func(d *Document) { tpl(d, "single").Nodes[0].Props["separator"] = "->" }, `"->" is not a valid separator`},
		"unknown key":    {func(d *Document) { d.Tokens.Elements["post-body"] = map[string]string{"color": "x"} }, "post-body"},
		"mega is a menu": {func(d *Document) { list(d).Props["submenu"] = "mega" }, `post-list has no property "submenu"`},
	} {
		t.Run(name, func(t *testing.T) {
			d := s7(t)
			tc.mut(&d)
			expectIssue(t, d, tc.want)
		})
	}
}

func TestS7MegaMenu(t *testing.T) {
	d := s7(t)
	menus := 0
	for i := range d.Parts {
		for j := range d.Parts[i].Nodes {
			menus += walkSetMenu(&d.Parts[i].Nodes[j])
		}
	}
	if menus == 0 {
		t.Fatal("the S7 document has no menu to make mega")
	}
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("mega menu refused: %v", got)
	}
}

func walkSetMenu(n *Node) int {
	found := 0
	if n.Type == NodeMenu {
		n.Props["submenu"] = "mega"
		found++
	}
	for i := range n.Children {
		found += walkSetMenu(&n.Children[i])
	}
	return found
}

// TestSamplePosts keeps the canvas samples usable by every target: unique
// page-safe slugs, ISO dates newest first, and an excerpt and body each.
func TestSamplePosts(t *testing.T) {
	if len(SamplePosts) < 3 {
		t.Fatalf("want at least 3 sample posts for a grid, got %d", len(SamplePosts))
	}
	if pageRe.MatchString(PreviewPosts) || slugRe.MatchString(PreviewPosts) {
		t.Fatalf("PreviewPosts %q could collide with a page slug", PreviewPosts)
	}
	seen := map[string]bool{}
	prev := "9999-12-31"
	for _, p := range SamplePosts {
		if !slugRe.MatchString(p.Slug) || seen[p.Slug] {
			t.Errorf("sample slug %q invalid or duplicate", p.Slug)
		}
		seen[p.Slug] = true
		if _, err := time.Parse("2006-01-02", p.Date); err != nil || p.Date > prev {
			t.Errorf("sample %q date %q not ISO or not newest first", p.Slug, p.Date)
		}
		prev = p.Date
		if p.Title == "" || p.Author == "" || p.Excerpt == "" || len(p.Body) == 0 || len(p.Categories) == 0 {
			t.Errorf("sample %q is missing a field", p.Slug)
		}
	}
}

func TestS7MegaMenuDepth(t *testing.T) {
	for _, tc := range []struct {
		name     string
		children []MenuItem
	}{
		{"no child slice", nil},
		{"empty child slice", []MenuItem{}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d := s7(t)
			root := MenuItem{Label: "Start", URL: "/"}
			column := MenuItem{Label: "Resources", URL: "/resources/"}
			leaf := MenuItem{Label: "Guides", URL: "/resources/guides/", Items: tc.children}
			column.Items = []MenuItem{leaf}
			root.Items = []MenuItem{column}
			d.Menus[0].Items = []MenuItem{root}
			if got := issues(t, d); len(got) != 0 {
				t.Fatalf("three actual menu levels must be valid: %v", got)
			}

			d.Menus[0].Items[0].Items[0].Items[0].Items = []MenuItem{{Label: "Fourth level", URL: "/too-deep/"}}
			expectIssue(t, d, "menus nest at most 3 levels")
		})
	}
}
