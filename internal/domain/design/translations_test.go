package design

import (
	"slices"
	"strings"
	"testing"
)

func bilingual(t *testing.T) Document {
	t.Helper()
	d := load(t, "simple")
	d.Schema = TranslationSchemaVersion
	d.Site = &Site{Language: "en", Locales: []ContentLocale{
		{Tag: "fr", Label: "Français", OnPage: true},
		{Tag: "ar", Label: "العربية", Direction: "rtl", OnPage: true, Hidden: true},
	}}
	home := &d.Pages[0]
	home.Translations = Translations{"fr": {Words: map[string]string{"title": "Accueil"}, From: map[string]string{"title": home.Title}}}
	home.Nodes = []Node{
		{Type: NodeHeading, Props: map[string]string{"text": "Hello", "level": "1", "textAlign": "left"},
			Translations: Translations{"fr": {Words: map[string]string{"text": "Bonjour"}}}},
		{Type: NodeParagraph, Props: map[string]string{"text": "Not translated"}},
		{Type: NodeButton, Props: map[string]string{"text": "About", "page": "about"}},
	}
	about := &d.Pages[1]
	about.Translations = Translations{"fr": {Words: map[string]string{"title": "À propos", "slug": "a-propos"}}}
	d.Menus[0].Items[0].Translations = Translations{"fr": {Words: map[string]string{"label": "Accueil"}}}
	return d
}

func TestOnePageBecomesAPageForEachLanguage(t *testing.T) {
	d := bilingual(t)
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("valid translations rejected: %s", got)
	}
	split := d.EachLanguage(false)
	if got := issues(t, split); len(got) != 0 {
		t.Fatalf("the split design does not validate: %s", got)
	}
	if len(split.Pages) != 2*len(d.Pages) {
		t.Fatalf("%d pages from %d", len(split.Pages), len(d.Pages))
	}
	id := split.PageIn("home", "FR")
	fr, _ := split.Page(id)
	if id == "home" || fr.Title != "Accueil" || fr.Home || split.PageRoute(fr) != "fr/" || split.PageLanguage(fr) != "fr" {
		t.Fatalf("French home page: %+v at %q", fr, split.PageRoute(fr))
	}
	if fr.Nodes[0].Prop("text") != "Bonjour" || fr.Nodes[1].Prop("text") != "Not translated" {
		t.Fatalf("French words: %+v", fr.Nodes)
	}
	about, _ := split.Page(split.PageIn("about", "fr"))
	if fr.Nodes[2].Prop("page") != about.ID || split.PageRoute(about) != "fr/a-propos/" {
		t.Fatalf("a French link leads to %q, the French page is %q at %q", fr.Nodes[2].Prop("page"), about.ID, split.PageRoute(about))
	}
	if got := split.OriginPath("page:" + fr.ID + "/0"); got != "page:home/0" {
		t.Fatalf("origin of the French heading: %q", got)
	}
	if len(split.ContentAlternates(fr, false)) != 2 {
		t.Fatalf("language versions: %+v", split.ContentAlternates(fr, false))
	}
	var french *Menu
	for i, m := range split.Menus {
		if split.OriginPath("menu:"+m.ID) == "menu:"+d.Menus[0].ID && m.ID != d.Menus[0].ID {
			french = &split.Menus[i]
		}
	}
	if french == nil || french.Items[0].Label != "Accueil" || french.Items[0].Page != fr.ID {
		t.Fatalf("French menu: %+v", french)
	}
	if d.Pages[0].Nodes[0].Prop("text") != "Hello" || d.Pages[0].Nodes[2].Prop("page") != "about" || d.Menus[0].Items[0].Label == "Accueil" {
		t.Fatal("splitting changed the original design")
	}
}

func TestLanguageInPreparationComesOnlyWhenWanted(t *testing.T) {
	d := bilingual(t)
	hidden := d.EachLanguage(false)
	if hidden.PageIn("home", "ar") != "home" {
		t.Fatal("a language still being prepared was published")
	}
	split := d.EachLanguage(true)
	ar, _ := split.Page(split.PageIn("home", "ar"))
	if split.PageDirection(ar) != "rtl" || ar.Nodes[0].Prop("textAlign") != "right" || ar.Nodes[0].Prop("text") != "Hello" {
		t.Fatalf("Arabic page: %+v", ar)
	}
	said := []string{}
	for _, i := range d.UntranslatedIssues() {
		said = append(said, i.Disposition)
	}
	if !slices.Equal(said, []string{"fallback", "omitted"}) {
		t.Fatalf("export report: %+v", d.UntranslatedIssues())
	}
}

func TestOriginalWordsAlone(t *testing.T) {
	d := bilingual(t)
	d.Site.Locales = append(d.Site.Locales, ContentLocale{Tag: "de", Label: "Deutsch"})
	alone := d.WithoutPageLanguages()
	if got := issues(t, alone); len(got) != 0 {
		t.Fatalf("the original pages do not validate: %s", got)
	}
	if alone.HoldsLanguages(true) || len(alone.Site.Locales) != 1 || len(alone.EachLanguage(true).Pages) != len(d.Pages) {
		t.Fatalf("languages left: %+v", alone.Site.Locales)
	}
	if len(d.Site.Locales) != 3 || !d.HoldsLanguages(false) {
		t.Fatal("the design itself changed")
	}
	d.Site.Locales[0].Hidden = true
	if d.HoldsLanguages(false) || !d.HoldsLanguages(true) || (Document{}).HoldsLanguages(true) {
		t.Fatal("languages still being prepared count as published")
	}
	if d.HasPageVersions() {
		t.Fatal("translations on the page count as separate pages")
	}
}

func TestReportCountsTranslationsOfAnotherOriginal(t *testing.T) {
	d := Document{Site: &Site{Locales: []ContentLocale{{Tag: "fr", Label: "Français", OnPage: true}}},
		Pages: []Page{{ID: "home", Status: PagePublished, Nodes: []Node{
			{Type: NodeHeading, Props: map[string]string{"text": "Now £9"}, Translations: Translations{"fr": {Words: map[string]string{"text": "Now 10 €"}, From: map[string]string{"text": ""}}}},
			{Type: NodeHeading, Props: map[string]string{"text": "Open"}, Translations: Translations{"fr": {Words: map[string]string{"text": "Ouvert"}, From: map[string]string{"text": "Open"}}}},
			{Type: NodeHeading, Props: map[string]string{"text": "Bread"}, Translations: Translations{"fr": {Words: map[string]string{"text": "Pain"}}}},
		}}}}
	got := d.UntranslatedIssues()
	if len(got) != 1 || !strings.Contains(got[0].Message, "to check again: 1.") {
		t.Fatalf("export report: %+v", got)
	}
}

func TestSeparatePageVersionWinsOverTheTranslation(t *testing.T) {
	d := bilingual(t)
	d.Pages = append(d.Pages, Page{ID: "propos", Slug: "propos", Title: "Propos", Status: PagePublished, Language: "fr", TranslationOf: "about"})
	split := d.EachLanguage(false)
	if split.PageIn("about", "fr") != "propos" || len(split.Pages) != 2*len(d.Pages)-2 {
		t.Fatalf("French page about: %q of %d pages", split.PageIn("about", "fr"), len(split.Pages))
	}
	fr, _ := split.Page(split.PageIn("home", "fr"))
	if fr.Nodes[2].Prop("page") != "propos" {
		t.Fatalf("French link leads to %q", fr.Nodes[2].Prop("page"))
	}
}

func TestSeparateVersionLeadsToTheLanguageOnOtherPages(t *testing.T) {
	d := bilingual(t)
	d.Parts = append(d.Parts, Part{ID: "footer-fr", Name: "Pied de page", Area: "footer", Nodes: []Node{
		{Type: NodeButton, Props: map[string]string{"text": "À propos", "page": "about"}},
		{Type: NodeMenu, Props: map[string]string{"menu": "menu-fr"}},
	}})
	d.Menus = append(d.Menus, Menu{ID: "menu-fr", Name: "Menu FR", Items: []MenuItem{
		{Label: "Plus", Page: "about", Panel: &MenuPanel{Caption: "À propos", CaptionPage: "about"}, Items: []MenuItem{{Label: "À propos", Page: "about"}}},
	}})
	shared := d.TemplateFor(d.Pages[0])
	d.Templates = append(d.Templates, Template{ID: "layout-fr", Name: "FR", Nodes: append(slices.Clone(shared.Nodes), Node{Type: NodePart, Props: map[string]string{"ref": "footer-fr"}})})
	d.Pages = append(d.Pages, Page{ID: "home-fr", Slug: "home-fr", Title: "Accueil", Status: PagePublished, Language: "fr", TranslationOf: "home", Template: "layout-fr", BelongsTo: "about",
		Nodes: []Node{{Type: NodeGroup, Children: []Node{{Type: NodeButton, Props: map[string]string{"text": "À propos", "page": "about"}}}}}})
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("invalid test design: %s", got)
	}
	split := d.EachLanguage(false)
	if got := issues(t, split); len(got) != 0 {
		t.Fatalf("the split design does not validate: %s", got)
	}
	about := split.PageIn("about", "fr")
	version, _ := split.Page("home-fr")
	footer, _ := split.Part("footer-fr")
	menu, _ := split.Menu("menu-fr")
	for place, got := range map[string]string{
		"page": version.Nodes[0].Children[0].Prop("page"), "place in menus": version.BelongsTo, "footer": footer.Nodes[0].Prop("page"),
		"menu": menu.Items[0].Items[0].Page, "menu panel": menu.Items[0].Panel.CaptionPage,
	} {
		if about == "about" || got != about {
			t.Errorf("%s of the French version leads to %q, want %q", place, got, about)
		}
	}
	// What the other languages show too keeps leading to the original.
	for i, m := range d.Menus[:len(d.Menus)-1] {
		if split.Menus[i].Items[0].Page != m.Items[0].Page {
			t.Errorf("the shared menu %s changed", m.ID)
		}
	}
	if d.Parts[len(d.Parts)-1].Nodes[0].Prop("page") != "about" || d.Pages[len(d.Pages)-1].Nodes[0].Children[0].Prop("page") != "about" {
		t.Error("splitting changed the original design")
	}
	// A layout both languages show leads to the original, as before.
	d.Pages[1].Template = "layout-fr"
	footer, _ = d.EachLanguage(false).Part("footer-fr")
	if got := footer.Nodes[0].Prop("page"); got != "about" {
		t.Errorf("a footer that English pages show too leads to %q", got)
	}
}

func TestTranslatedAddressesStayApart(t *testing.T) {
	d := bilingual(t)
	d.Pages[1].Translations["fr"].Words["slug"] = d.Pages[0].Slug
	split := d.EachLanguage(true)
	if got := issues(t, split); len(got) != 0 {
		t.Fatalf("addresses clash: %s", got)
	}
	routes := map[string]string{}
	for _, p := range split.Pages {
		route := split.PageRoute(p)
		if other := routes[route]; other != "" {
			t.Errorf("%s and %s share the address %q", other, p.ID, route)
		}
		routes[route] = p.ID
	}
}

func TestTranslatedRichTextFollowsItsOwnWords(t *testing.T) {
	n := Node{Type: NodeParagraph, Props: map[string]string{"text": "Big day", "rich": `[["b","Big"]," day"]`}}
	n.Translations = Translations{"fr": {Words: map[string]string{"text": "Grand jour"}}}
	if got := n.wordsIn("fr"); got["text"] != "Grand jour" || got["rich"] != "" {
		t.Fatalf("French kept the English formatting: %v", got)
	}
	if got := n.wordsIn("de"); got["rich"] == "" {
		t.Fatalf("the original lost its formatting: %v", got)
	}
}

func TestMirroredSides(t *testing.T) {
	for name, tc := range map[string]struct{ in, want map[string]string }{
		"sides": {map[string]string{"textAlign@desktop": "right", "paddingLeft": "large", "gradientAngle": "90", "offsetRight@desktop": "2rem"},
			map[string]string{"textAlign@desktop": "left", "paddingRight": "large", "gradientAngle": "270", "offsetLeft@desktop": "2rem"}},
		"boxes": {map[string]string{"padding": "1rem 2rem 3rem 4rem", "borderRadius": "1px 2px 3px"},
			map[string]string{"padding": "1rem 4rem 3rem 2rem", "borderRadius": "2px 1px 2px 3px"}},
		"photo":      {map[string]string{"backgroundPosition": "top left"}, map[string]string{"backgroundPosition": "top left"}},
		"decoration": {map[string]string{"backgroundPosition": "top left", "backgroundWidth": "8rem"}, map[string]string{"backgroundPosition": "top right", "backgroundWidth": "8rem"}},
	} {
		got := mirrorSides(tc.in)
		for key, want := range tc.want {
			if got[key] != want || len(got) != len(tc.want) {
				t.Errorf("%s: got %v; want %v", name, got, tc.want)
				break
			}
		}
	}
}

func TestTranslationsAreProtectedFromOlderBuilds(t *testing.T) {
	d := bilingual(t)
	d.Schema = AuthoringControlsSchemaVersion
	if got := strings.Join(issues(t, d), "\n"); !strings.Contains(got, "require schema 29") {
		t.Fatalf("an older schema accepted translations: %s", got)
	}
	if next := d.ForWrite(); next.Schema != TranslationSchemaVersion {
		t.Fatalf("written with schema %d", next.Schema)
	}
	plain := load(t, "simple")
	if next := plain.ForWrite(); next.Schema >= TranslationSchemaVersion {
		t.Fatalf("a design in one language moved to schema %d", next.Schema)
	}
}

func TestFontOfALanguage(t *testing.T) {
	d := bilingual(t)
	d.Site.Locales[1].Font, d.Site.Locales[1].HeadingLineHeight = d.Tokens.Fonts[0].Slug, "1.25"
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("a language's font was refused: %s", got)
	}
	d.Site.Locales[1].Font, d.Site.Locales[1].HeadingLineHeight = "gone", "1.25; }"
	if got := issues(t, d); len(got) != 2 {
		t.Fatalf("issues: %s", got)
	}
	d.Site.Locales = []ContentLocale{{Tag: "ar", Label: "العربية", Font: d.Tokens.Fonts[0].Slug}}
	if !d.usesTranslations() {
		t.Error("an older build would drop the font without a word")
	}
}

func TestInvalidTranslationsAreNamed(t *testing.T) {
	d := bilingual(t)
	d.Pages[0].Translations["fr"].Words["slug"] = "À propos"
	d.Pages[0].Nodes[0].Translations["not a tag"] = Translation{}
	d.Pages[0].Nodes[1].Translations = Translations{"fr": {Words: map[string]string{"text": "Un", "rich": `["Deux"]`}}}
	got := strings.Join(issues(t, d), "\n")
	for _, want := range []string{"invalid address", "language must be a tag", "same words as the plain text"} {
		if !strings.Contains(got, want) {
			t.Errorf("no complaint about %q in:\n%s", want, got)
		}
	}
}

func TestEveryTranslatableWordBelongsToAKnownElement(t *testing.T) {
	for kind, fields := range nodeWords {
		if len(fields) == 0 {
			t.Errorf("%s lists no words", kind)
		}
	}
}
