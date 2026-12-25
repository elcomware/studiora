package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestTakeApartMarksWhatTheHostFills(t *testing.T) {
	words := func(s string) design.Node {
		return design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": s}}
	}
	d := &design.Document{
		Schema: 28,
		Meta:   design.Meta{Name: "Kiln", Description: "Pots"},
		Pages: []design.Page{
			{ID: "home", Slug: "home", Title: "Home", Home: true, Status: design.PagePublished, Nodes: []design.Node{
				words("First"), {Type: design.NodeTabs, Children: []design.Node{{Type: design.NodeTab, Props: map[string]string{"text": "Tab"}}}}, {Type: design.NodeContactForm},
				{Type: design.NodeButton, Props: map[string]string{"text": "About", "page": "about"}},
			}},
			{ID: "about", Slug: "about", Title: "About", Status: design.PagePublished, Nodes: []design.Node{words("Us")}},
			{ID: "draft", Slug: "draft", Title: "Draft", Status: design.PageDraft, Nodes: []design.Node{words("Later")}},
		},
		Parts: []design.Part{{ID: "top", Name: "Top", Area: design.AreaHeader, Nodes: []design.Node{{Type: design.NodeSiteTitle}, {Type: design.NodeSiteTagline}, {Type: design.NodeMenu, Props: map[string]string{"menu": "main"}}}}},
		Templates: []design.Template{{ID: "index", Nodes: []design.Node{
			{Type: design.NodePart, Props: map[string]string{"ref": "top"}}, {Type: design.NodeBreadcrumbs, Props: map[string]string{"home": "Start"}}, {Type: design.NodePageTitle}, {Type: design.NodeContent},
		}}},
		Menus: []design.Menu{{ID: "main", Name: "Main", Items: []design.MenuItem{{Label: "About", Page: "about"}}}},
	}
	src := ports.Source{Kind: project.KindSite, Slug: "kiln", Design: d}
	host := Host{Root: "ROOT/", Shell: ".shell", Content: "<CONTENT>", PageTitle: "<TITLE>", SiteTitle: "<SITE>", Tagline: "<TAGLINE>", Languages: "<LANGUAGES>",
		Part:        func(p design.Part) string { return "<PART " + p.ID + ">" },
		Menu:        func(_ design.Node, m design.Menu, _ string) string { return "<MENU " + m.ID + ">" },
		Breadcrumbs: func(home, _ string) string { return "<CRUMBS " + home + ">" },
		Contact:     func(design.Node) string { return "<CONTACT>" },
	}
	got, err := TakeApart(src, host)
	if err != nil {
		t.Fatal(err)
	}
	home := got.Pages["home"]
	if len(got.Pages) != 2 || len(home) != 4 || home[0].HTML != "<p>First</p>" || home[1].Node.Type != design.NodeTabs {
		t.Fatalf("want two published pages, taken apart by section: %+v", got.Pages)
	}
	for text, words := range map[string][]string{
		home[2].HTML:                {"<CONTACT>"},
		home[3].HTML:                {`href="ROOT/about"`},
		got.Parts["top"].HTML:       {"<SITE>", "<TAGLINE>", "<MENU main>"},
		got.Templates["index"].HTML: {"<PART top>", "<CRUMBS Start>", "<TITLE>", "<CONTENT>"},
		got.CSS:                     {".shell"},
	} {
		for _, word := range words {
			if !strings.Contains(text, word) {
				t.Errorf("%q is missing in %.300s", word, text)
			}
		}
	}
	if strings.Contains(got.Templates["index"].HTML, "<SITE>") || strings.Contains(got.Templates["index"].HTML, "<body") {
		t.Error("a template holds the place of a part, not the part or the whole document")
	}
	if len(got.Scripts) != 1 || got.Scripts["studiora-tabs.js"] == "" {
		t.Errorf("scripts: %v", got.Scripts)
	}
	drafts := 0
	for _, issue := range HostIssues(src) {
		if issue.Path == "page:draft" && issue.Disposition == "omitted" {
			drafts++
		}
		if strings.Contains(issue.Message, "Static HTML") {
			t.Errorf("speaks of another target: %s", issue.Message)
		}
	}
	if drafts != 1 {
		t.Error("does not say that the draft is left out")
	}
}
