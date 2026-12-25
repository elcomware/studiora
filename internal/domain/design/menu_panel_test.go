package design

import (
	"strings"
	"testing"
)

func TestPanelGroupsStartAtEachNamedLink(t *testing.T) {
	it := MenuItem{Label: "Work", Items: []MenuItem{{Label: "a"}, {Label: "b", GroupTitle: "Two"}, {Label: "c"}, {Label: "d", GroupTitle: "Three"}}}
	var got []string
	for _, g := range it.PanelGroups() {
		names := g.Title + ":"
		for _, child := range g.Items {
			names += child.Label
		}
		got = append(got, names)
	}
	if strings.Join(got, " ") != ":a Two:bc Three:d" || !it.PanelSections() {
		t.Fatalf("got %v", got)
	}
	plain := MenuItem{Label: "Work", Items: []MenuItem{{Label: "a", Description: "x"}}}
	if plain.PanelSections() {
		t.Error("a description alone turned a plain panel into columns")
	}
	plain.Panel = &MenuPanel{Caption: "Read"}
	if plain.PanelSections() {
		t.Error("a caption without a picture turned a plain panel into columns")
	}
	plain.PanelImage, plain.Page = "assets/a.png", "home"
	if !plain.PanelSections() || plain.CaptionTarget().Page != "home" {
		t.Error("a caption should open the item's own page by default")
	}
	plain.Panel.CaptionURL = "/report/"
	if target := plain.CaptionTarget(); target.URL != "/report/" || target.Page != "" {
		t.Errorf("a caption's own address is lost: %+v", target)
	}
}

func TestMenuPanelsAndPageOwnersAreCheckedAndNeedSchema28(t *testing.T) {
	for name, tt := range map[string]struct {
		change func(*Document)
		issue  string
	}{
		"description":  {func(d *Document) { d.Menus[0].Items[0].Description = "A line" }, ""},
		"panel":        {func(d *Document) { d.Menus[0].Items[0].Panel = &MenuPanel{Link: "See all"} }, ""},
		"owner":        {func(d *Document) { d.Pages[1].BelongsTo = d.Pages[0].ID }, ""},
		"markup":       {func(d *Document) { d.Menus[0].Items[0].Description = "<b>x</b>" }, "plain text"},
		"long group":   {func(d *Document) { d.Menus[0].Items[0].GroupTitle = strings.Repeat("a", 81) }, "at most 80"},
		"caption page": {func(d *Document) { d.Menus[0].Items[0].Panel = &MenuPanel{Caption: "x", CaptionPage: "gone"} }, `unknown page "gone"`},
		"caption url":  {func(d *Document) { d.Menus[0].Items[0].Panel = &MenuPanel{CaptionURL: "javascript:x"} }, "unsafe URL"},
		"own owner":    {func(d *Document) { d.Pages[1].BelongsTo = d.Pages[1].ID }, "another page"},
	} {
		d := load(t, "simple")
		tt.change(&d)
		d.Schema = SchemaVersion
		if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "schema 28") {
			t.Errorf("%s: an older schema was accepted: %v", name, err)
		}
		d.Schema = d.protectedSchema(SchemaVersion, false)
		if d.Schema != AuthoringControlsSchemaVersion {
			t.Errorf("%s: schema %d", name, d.Schema)
		}
		err := d.Validate()
		if tt.issue == "" && err != nil || tt.issue != "" && (err == nil || !strings.Contains(err.Error(), tt.issue)) {
			t.Errorf("%s: %v", name, err)
		}
	}
}
