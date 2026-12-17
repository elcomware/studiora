package design

import (
	"bytes"
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

func TestResourceMenuProjectionTracksPublishedMenuAndRetainsTargets(t *testing.T) {
	doc := Document{
		Site:  &Site{SEO: &SiteSEO{BaseURL: "https://example.test/client/"}},
		Pages: []Page{{ID: "about", Slug: "about", Status: PagePublished}, {ID: "draft", Slug: "draft"}},
		Menus: []Menu{{ID: "resources", Name: "Community resources", Items: []MenuItem{
			{Label: "About & services", Page: "about", Anchor: "services", Icon: "globe", PanelImage: "assets/hero.png"},
			{Label: "Never shown draft", Page: "draft", Items: []MenuItem{{Label: "Local contacts", URL: "/contact", Icon: "assets/icon-contact.svg"}}},
			{Label: "Skip missing destination", Page: "missing"},
			{Label: "National library", URL: "https://library.test/collections", Items: []MenuItem{{Label: "Write to the librarian", URL: "mailto:library@example.test"}, {Label: "Same origin", URL: "https://EXAMPLE.test:443/guide"}}},
			{Label: "Ignore unknown icon", URL: "#directory", Icon: "missing-icon"},
			{Label: "Bad web service", URL: "ftp://files.example.test/"},
			{Label: "Both destinations", Page: "about", URL: "/another"},
		}}},
	}
	before, _ := json.Marshal(doc)
	got, err := ProjectResourceMenu(doc, "resources")
	if err != nil {
		t.Fatal(err)
	}
	if got.Name != "Community resources" || got.Omitted != 4 || len(got.Entries) != 4 {
		t.Fatalf("wrong menu: %#v", got)
	}
	names := []string{}
	for _, row := range got.Entries {
		names = append(names, row.Label)
	}
	if strings.Join(names, "|") != "About & services|Local contacts|National library|Ignore unknown icon" {
		t.Fatalf("order %+v", names)
	}
	a, c, b, f := got.Entries[0], got.Entries[1], got.Entries[2], got.Entries[3]
	if a.PageID != "about" || a.Anchor != "services" || a.URL != "" || a.Icon != "globe" || a.Relation != ResourceSite {
		t.Fatalf("lost typed target: %#v", a)
	}
	if c.URL != "/contact" || c.Icon != "assets/icon-contact.svg" || c.Relation != ResourceSite {
		t.Fatalf("lost promoted child: %#v", c)
	}
	if b.Relation != ResourceOutside || len(b.Children) != 2 || b.Children[0].Relation != ResourceContact || b.Children[1].Relation != ResourceSite {
		t.Fatalf("wrong absolute relation: %#v", b)
	}
	if f.Relation != ResourceSite || f.Icon != "" {
		t.Fatalf("unexpected fragment/icon: %#v", f)
	}
	got.Entries[0].Label = "independent query"
	got.Entries[2].Children[0].URL = "/rewritten-only-in-view"
	after, _ := json.Marshal(doc)
	if !bytes.Equal(before, after) {
		t.Fatal("projection changed the source document")
	}
	doc.Menus[0].Items[0].Label = "Updated in the menu editor"
	latest, err := ProjectResourceMenu(doc, "resources")
	if err != nil || latest.Entries[0].Label != "Updated in the menu editor" {
		t.Fatalf("not resolved at read time: %#v, %v", latest, err)
	}
}

func TestResourceMenuClassificationIsConservativeWithoutAnExactWebsiteOrigin(t *testing.T) {
	tests := []struct {
		base, href string
		want       ResourceRelation
	}{
		{"https://sample.test/subfolder/", "https://sample.test:443/other", ResourceSite},
		{"https://sample.test", "https://sample.test:444/path", ResourceOutside},
		{"https://sample.test", "http://sample.test/path", ResourceOutside},
		{"https://sample.test", "https://docs.sample.test/path", ResourceOutside},
		{"https://sample.test.", "https://sample.test/path", ResourceOutside},
		{"https://[2001:db8::1]", "https://[2001:0DB8:0:0:0:0:0:1]:443/path", ResourceSite},
		{"https://[::ffff:192.0.2.1]", "https://192.0.2.1/path", ResourceOutside},
		{"", "https://sample.test/path", ResourceUnknown},
		{"https://sample.test/?configured=wrong", "https://sample.test/path", ResourceUnknown},
		{"https://bücher.test", "https://xn--bcher-kva.test/path", ResourceUnknown},
		{"https://sample.test", "/resources", ResourceSite},
		{"", "tel:+12025550100", ResourceContact},
	}
	for _, tc := range tests {
		t.Run(tc.base+" "+tc.href, func(t *testing.T) {
			doc := Document{Site: &Site{SEO: &SiteSEO{BaseURL: tc.base}}, Menus: []Menu{{ID: "m", Items: []MenuItem{{Label: "Resource", URL: tc.href}}}}}
			out, err := ProjectResourceMenu(doc, "m")
			if err != nil || len(out.Entries) != 1 || out.Entries[0].Relation != tc.want {
				t.Fatalf("got %#v, %v; want %s", out, err, tc.want)
			}
		})
	}
}

func TestResourceMenuProjectionFailsRatherThanTruncatingAnOversizedBinding(t *testing.T) {
	doc := Document{}
	if _, err := ProjectResourceMenu(doc, "missing"); !errors.Is(err, ErrResourceMenuMissing) {
		t.Fatalf("missing menu: %v", err)
	}
	item := MenuItem{Label: "Child", URL: "/safe"}
	deep := item
	for i := 0; i < 3; i++ {
		deep = MenuItem{Label: "Parent", URL: "/parent", Items: []MenuItem{deep}}
	}
	doc.Menus = []Menu{{ID: "m", Items: []MenuItem{deep}}}
	if _, err := ProjectResourceMenu(doc, "m"); !errors.Is(err, ErrResourceMenuLimit) {
		t.Fatalf("deep menu: %v", err)
	}
	rows := make([]MenuItem, 513)
	for i := range rows {
		rows[i] = item
	}
	doc.Menus[0].Items = rows
	if _, err := ProjectResourceMenu(doc, "m"); !errors.Is(err, ErrResourceMenuLimit) {
		t.Fatalf("large menu: %v", err)
	}
	doc.Menus[0].Items = rows[:512]
	out, err := ProjectResourceMenu(doc, "m")
	if err != nil || len(out.Entries) != 512 {
		t.Fatalf("bounded menu rejected: %v, rows %d", err, len(out.Entries))
	}
}
