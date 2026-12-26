package design

import (
	"slices"
	"strings"
	"testing"
)

func localizedFixture(t *testing.T) Document {
	t.Helper()
	d := load(t, "simple")
	d.Site = &Site{Language: "en", Locales: []ContentLocale{
		{Tag: "fr-CA", Label: "Français"},
		{Tag: "ar", Label: "العربية", Direction: "rtl"},
	}}
	d.Pages = append(d.Pages,
		Page{ID: "accueil", Slug: "accueil", Title: "Accueil", Status: PagePublished, Language: "fr-CA", TranslationOf: "home"},
		Page{ID: "a-propos", Slug: "a-propos", Title: "À propos", Status: PagePublished, Language: "fr-CA", TranslationOf: "about"},
		Page{ID: "tawasol", Slug: "tawasol", Title: "اتصل بنا", Status: PageDraft, Language: "ar", TranslationOf: "home"},
	)
	return d
}

func TestLocalizedPageRoutes(t *testing.T) {
	d := localizedFixture(t)
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("valid localization rejected: %s", got)
	}
	for id, expect := range map[string][3]string{
		"home":     {"", "en", ""},
		"about":    {"about/", "en", ""},
		"accueil":  {"fr-ca/", "fr-CA", ""},
		"a-propos": {"fr-ca/a-propos/", "fr-CA", ""},
		"tawasol":  {"ar/", "ar", "rtl"},
	} {
		page, _ := d.Page(id)
		got := []string{d.PageRoute(page), d.PageLanguage(page), d.PageDirection(page)}
		if !slices.Equal(got, expect[:]) {
			t.Errorf("%s: got %#v; want %#v", id, got, expect)
		}
	}
	ca, _ := d.Page("accueil")
	got := d.ContentAlternates(ca, false)
	if len(got) != 2 || got[0].ID != "home" || got[1].ID != "accueil" {
		t.Fatalf("published alternate set: %#v", got)
	}
	withDraft := d.ContentAlternates(ca, true)
	if len(withDraft) != 3 || withDraft[2].ID != "tawasol" {
		t.Fatalf("preview alternate set: %#v", withDraft)
	}
}

func TestUnconfiguredContentRetainsExistingPageRoutes(t *testing.T) {
	d := load(t, "simple")
	page, _ := d.Page("about")
	if d.PageRoute(page) != "about/" || d.PageLanguage(page) != "en" || len(d.ContentAlternates(page, false)) != 1 {
		t.Fatal("default site behavior changed")
	}
}

func TestLocaleValidationRejectsBrokenLinksAndRouteCollisions(t *testing.T) {
	for _, tc := range []struct {
		name, want string
		edit       func(*Document)
	}{
		{"unknown locale", "not a configured locale", func(d *Document) { d.Pages[3].Language = "es" }},
		{"unknown primary", "must reference a primary-language page", func(d *Document) { d.Pages[3].TranslationOf = "not-present" }},
		{"secondary primary", "must reference a primary-language page", func(d *Document) { d.Pages[4].TranslationOf = "accueil" }},
		{"duplicate alternate", "already has a translation in fr-CA", func(d *Document) { d.Pages[4].TranslationOf = "home" }},
		{"duplicate locale tag", "duplicate locale", func(d *Document) {
			d.Site.Locales = append(d.Site.Locales, ContentLocale{Tag: "fr-ca", Label: "Français alternatif"})
		}},
		{"bad direction", "direction must be", func(d *Document) { d.Site.Locales[1].Direction = "sideways" }},
		{"primary directory collision", "reserved for the fr-CA locale", func(d *Document) { d.Pages[1].Slug = "fr-ca" }},
		{"published alternate of draft", "the primary page must be published", func(d *Document) { d.Pages[0].Status = PageDraft }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d := localizedFixture(t)
			tc.edit(&d)
			got := strings.Join(issues(t, d), "\n")
			if !strings.Contains(got, tc.want) {
				t.Fatalf("want %q in validation output, got %q", tc.want, got)
			}
		})
	}
}

func TestLanguageName(t *testing.T) {
	d := localizedFixture(t)
	for tag, want := range map[string]string{"en": "English", "EN-gb": "English", "fr-ca": "Français", "pt-BR": "Português", "tlh": "tlh"} {
		if got := d.LanguageName(tag); got != want {
			t.Errorf("%s = %q, want %q", tag, got, want)
		}
	}
}

func TestLanguageCodesNeedAuthoringControls(t *testing.T) {
	n := Node{Type: NodeLanguageSwitcher, Props: map[string]string{"languageNames": "code"}}
	if !n.usesAuthoringControls() || (Node{Type: NodeLanguageSwitcher}).usesAuthoringControls() {
		t.Error("only a switcher that shows codes needs the newer schema")
	}
}
