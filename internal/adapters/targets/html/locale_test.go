package html

import (
	"encoding/xml"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestLocalizedHTMLPathsAndReciprocalLinks(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Site = &design.Site{
		Language: "en",
		Locales: []design.ContentLocale{
			{Tag: "fr-CA", Label: "Français & canadien"},
			{Tag: "ar", Label: "العربية", Direction: "rtl"},
			{Tag: "es", Label: "Español"},
		},
		SEO: &design.SiteSEO{BaseURL: "https://example.test/sub/site"},
	}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: "language-switcher", Props: map[string]string{"label": "Site languages"}})
	d.Pages = append(d.Pages,
		design.Page{ID: "accueil", Slug: "accueil", Title: "Accueil", Status: design.PagePublished, Language: "fr-CA", TranslationOf: "home", Nodes: []design.Node{
			{Type: design.NodeButton, Props: map[string]string{"text": "À propos", "page": "about"}},
		}},
		design.Page{ID: "a-propos", Slug: "a-propos", Title: "À propos", Status: design.PagePublished, Language: "fr-CA", TranslationOf: "about"},
		design.Page{ID: "arabic-home", Slug: "arabic-home", Title: "أهلا", Status: design.PagePublished, Language: "ar", TranslationOf: "home", SEO: &design.PageSEO{NoIndex: true}},
		design.Page{ID: "inicio", Slug: "inicio", Title: "Inicio", Status: design.PageDraft, Language: "es", TranslationOf: "home"},
	)
	d.Pages[1].Nodes = append(d.Pages[1].Nodes,
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Our team", "anchor": "team"}},
	)
	d.Menus[0].Items = append(d.Menus[0].Items, design.MenuItem{Label: "Our team", Page: "about", Anchor: "team"})
	src := ports.Source{Design: d}
	out := compile(t, src)
	home := string(out.Files["site/index.html"])
	src.Design.Schema = design.AuthoringControlsSchemaVersion
	src.Design.Parts[0].Nodes[len(d.Parts[0].Nodes)-1].Props["languageNames"] = "code"
	codes := string(compile(t, src).Files["site/index.html"])
	fr := string(out.Files["site/fr-ca/index.html"])
	about := string(out.Files["site/fr-ca/a-propos/index.html"])
	ar := string(out.Files["site/ar/index.html"])
	for _, check := range []struct{ doc, want string }{
		{home, `rel="alternate" hreflang="fr-CA" href="https://example.test/sub/site/fr-ca/"`},
		{fr, `rel="alternate" hreflang="en" href="https://example.test/sub/site/"`},
		{fr, `rel="alternate" hreflang="x-default" href="https://example.test/sub/site/"`},
		{fr, `rel="canonical" href="https://example.test/sub/site/fr-ca/"`},
		{fr, `<html lang="fr-CA" dir="ltr">`},
		{fr, `href="../fr-ca/a-propos/"`},
		{fr, `href="../about/#team">Our team`},
		{fr, `href="../studiora.css"`},
		{fr, `aria-label="Site languages"`},
		{fr, `lang="fr-CA" aria-current="page"`},
		{fr, "Français &amp; canadien"},
		{home, `aria-current="page" dir="auto">English</a>`},
		{codes, `class="studiora-language-switcher is-codes"`},
		{codes, `lang="fr-CA" aria-label="Français &amp; canadien" dir="auto">FR-CA</a>`},
		{about, `href="../../fr-ca/"`},
		{ar, `<html lang="ar" dir="rtl">`},
		{ar, `aria-label="Site languages"`},
	} {
		if !strings.Contains(check.doc, check.want) {
			t.Errorf("localized output lacks %s", check.want)
		}
	}
	if len(out.Files["site/es/index.html"]) != 0 || strings.Contains(home, `hreflang="es"`) || strings.Contains(home, `rel="alternate" hreflang="ar"`) {
		t.Error("draft/noindex translations were exposed in public indexing metadata")
	}
	if strings.Contains(ar, `rel="alternate"`) {
		t.Error("noindex translation should not emit search alternates")
	}
	var sitemap struct {
		URLs []string `xml:"url>loc"`
	}
	if err := xml.Unmarshal(out.Files["site/sitemap.xml"], &sitemap); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(strings.Join(sitemap.URLs, ","), "https://example.test/sub/site/fr-ca/a-propos/") ||
		strings.Contains(strings.Join(sitemap.URLs, ","), "/ar/") {
		t.Fatalf("localized sitemap: %v", sitemap)
	}
	src.Preview = true
	preview := compile(t, src)
	if body := string(preview.Files["site/accueil/index.html"]); len(body) == 0 || !strings.Contains(body, `lang="fr-CA"`) ||
		strings.Contains(body, `rel="alternate"`) || !strings.Contains(body, `href="../inicio/"`) {
		t.Fatal("canvas paths must remain editor-compatible and include draft preview only")
	}
}

// The original of a page that holds its languages itself offers them on the
// canvas too, as each language does.
func TestCanvasOffersTheLanguagesAPageHolds(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Schema = design.TranslationSchemaVersion
	d.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français", OnPage: true}, {Tag: "ar", Label: "العربية", Direction: "rtl", OnPage: true, Hidden: true}}}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeLanguageSwitcher})
	split := d.EachLanguage(true)
	for language, doc := range map[string]*design.Document{"en": d, "fr": &split} {
		pages := len(doc.Pages)
		frame, err := (Target{}).RenderCanvas(ports.Source{Design: doc, Preview: true}, split.PageIn("about", language), "")
		if err != nil {
			t.Fatal(err)
		}
		for _, tag := range []string{"en", "fr", "ar"} {
			if !strings.Contains(frame.Body, `lang="`+tag+`"`) {
				t.Errorf("the %s page does not offer %s", language, tag)
			}
		}
		if strings.Contains(frame.Body, "No translations are linked") || len(doc.Pages) != pages {
			t.Errorf("the %s page says that it has no translations, or the design changed", language)
		}
	}
}
