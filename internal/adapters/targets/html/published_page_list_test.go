package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestPublishedPageListStaticAndCanvasUseOnlyExactPublishedDestinations(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{
		{Tag: "fr-CA", Label: "Français"},
		{Tag: "ar", Label: "العربية", Direction: "rtl"},
	}}
	list := design.Node{Type: design.NodePublishedPageList, Props: map[string]string{
		"pageListLimit": "3", "pageListBadge": "<Ressource>", "pageListBadgePosition": "before", "pageListEmpty": "<Aucun résultat>",
	}}
	d.Pages = append(d.Pages,
		design.Page{ID: "accueil", Slug: "accueil", Title: "Accueil", Language: "fr-CA", Status: design.PagePublished, TranslationOf: "home"},
		design.Page{ID: "fr-current", Slug: "ressources", Title: "Ressources", Language: "fr-CA", Status: design.PagePublished, Nodes: []design.Node{list}},
		design.Page{ID: "fr-link", Slug: "guide", Title: "Atelier <public> & aide", Language: "fr-CA", Status: design.PagePublished},
		design.Page{ID: "fr-draft", Slug: "draft-guide", Title: "FRENCH_DRAFT_NEVER", Language: "fr-CA", Status: design.PageDraft},
		design.Page{ID: "ar-current", Slug: "arabic-resources", Title: "موارد", Language: "ar", Status: design.PagePublished, Nodes: []design.Node{list}},
		design.Page{ID: "en-other", Slug: "unlisted", Title: "OTHER_LANGUAGE_NEVER", Status: design.PagePublished},
	)
	*d = d.ForWrite()
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	out := compile(t, ports.Source{Design: d})
	body := string(out.Files["site/fr-ca/ressources/index.html"])
	for _, needle := range []string{`<ul class="published-page-list">`, `<li><span class="published-page-list-badge">&lt;Ressource&gt;</span> <a href="../../fr-ca/guide/">Atelier &lt;public&gt; &amp; aide</a></li>`} {
		if !strings.Contains(body, needle) {
			t.Errorf("missing static %q", needle)
		}
	}
	for _, prohibited := range []string{"FRENCH_DRAFT_NEVER", "OTHER_LANGUAGE_NEVER", "&lt;Aucun résultat&gt;"} {
		if strings.Contains(body, prohibited) {
			t.Errorf("unexpected static %q", prohibited)
		}
	}
	if len(out.Files["site/fr-ca/guide/index.html"]) == 0 {
		t.Fatal("no exported exact destination")
	}
	ar := string(out.Files["site/ar/arabic-resources/index.html"])
	if !strings.Contains(ar, `<html lang="ar" dir="rtl">`) ||
		!strings.Contains(ar, `<p class="published-page-list-empty">&lt;Aucun résultat&gt;</p>`) ||
		strings.Contains(ar, `<ul class="published-page-list">`) {
		t.Fatal("empty RTL collection is not only author copy")
	}
	out = compile(t, ports.Source{Design: d, Preview: true})
	canvas := string(out.Files["site/ressources/index.html"])
	if !strings.Contains(canvas, `<a href="../guide/">Atelier &lt;public&gt; &amp; aide</a>`) ||
		strings.Contains(canvas, "FRENCH_DRAFT_NEVER") || strings.Contains(canvas, "OTHER_LANGUAGE_NEVER") {
		t.Fatal("canvas did not use editor route or leaked excluded destinations")
	}
	// The collection is rebuilt from the snapshot, not stored copies.
	for i := range d.Pages {
		if d.Pages[i].ID == "fr-link" {
			d.Pages[i].Status = design.PageDraft
		}
	}
	out = compile(t, ports.Source{Design: d})
	revised := string(out.Files["site/fr-ca/ressources/index.html"])
	if !strings.Contains(revised, `<p class="published-page-list-empty">&lt;Aucun résultat&gt;</p>`) ||
		strings.Contains(revised, `<ul class="published-page-list">`) ||
		strings.Contains(revised, `Atelier &lt;public&gt;`) {
		t.Fatal("unpublished destination survived rebuild")
	}
}
