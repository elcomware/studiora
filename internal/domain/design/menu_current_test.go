package design

import "testing"

func TestMenuCurrentSectionsPicksOneSectionPerPage(t *testing.T) {
	page := func(id string, items ...MenuItem) MenuItem { return MenuItem{Label: id, Page: id, Items: items} }
	menu := []MenuItem{
		page("stories", page("events"), page("join"), page("team"), page("news")),
		page("about", page("team"), page("events"), MenuItem{Label: "Map", Page: "visit", Anchor: "map"}),
		page("join"),
	}
	d := Document{Pages: []Page{{ID: "stories"}, {ID: "about"}, {ID: "join"}, {ID: "events"}, {ID: "visit"}, {ID: "team", BelongsTo: "about"}, {ID: "news", BelongsTo: "join"}}}
	got := d.MenuCurrentSections(menu)
	for id, want := range map[string]int{
		"join":    2, // its own item, not the copy under Stories
		"events":  0, // the first section that lists it
		"team":    1, // the page it belongs to
		"stories": 0,
		"news":    2, // the page it belongs to, which does not list it
	} {
		if section, ok := got[id]; !ok || section != want {
			t.Errorf("%s is current in section %d, want %d", id, section, want)
		}
	}
	if _, ok := got["visit"]; ok {
		t.Error("a link to one section of a page marks the page as current")
	}
}
