package wordpress

import (
	"bytes"
	"encoding/json"
	"encoding/xml"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestPortableLocalePlanPreservesIdentitiesAndDrafts(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	src.ProjectID = "project-bakery"
	src.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français"}}}
	src.Design.Pages = append(src.Design.Pages, design.Page{
		ID: "accueil", Slug: "accueil", Title: "Accueil", Status: design.PageDraft, TranslationOf: "home", Language: "fr",
	})
	src.Design.Parts[0].Nodes = append(src.Design.Parts[0].Nodes, design.Node{
		Type: design.NodeLanguageSwitcher, Props: map[string]string{"label": `Languages "et +" [etc]`},
	})
	out, err := (Target{}).Compile(src)
	if err != nil || len(out) != 2 {
		t.Fatalf("theme and portable site content: %v", err)
	}
	theme, content := out[0].Files, out[1].Files
	if !bytes.Contains(theme["acme/functions.php"], []byte("studiora-locales.php")) ||
		!bytes.Contains(theme["acme/studiora-locales.php"], []byte("function_exists( 'pll_the_languages' )")) ||
		!bytes.Contains(theme["acme/parts/header.html"], []byte("<!-- wp:shortcode")) ||
		bytes.Contains(theme["acme/parts/header.html"], []byte(`"et +"`)) {
		t.Fatalf("missing safe shortcode in theme header: %s", theme["acme/parts/header.html"])
	}
	var p portableLocalePlan
	if err := json.Unmarshal(content["acme-content/page-languages.json"], &p); err != nil {
		t.Fatal(err)
	}
	first, french := p.Pages[0], p.Pages[len(p.Pages)-1]
	if first.Group != french.Group || first.Identity == french.Identity || first.Language != "en" || french.Language != "fr" {
		t.Fatalf("unexpected language group: %+v / %+v", first, french)
	}
	wxr := string(content["acme-content/content.xml"])
	if !strings.Contains(wxr, "<guid>"+portableOrigin+"/records/localized-page/"+french.Identity+"</guid>") ||
		!strings.Contains(wxr, "<wp:meta_key>"+localeMeta+"</wp:meta_key>") ||
		!strings.Contains(wxr, "<wp:status>draft</wp:status>") ||
		len(content["acme-content/assign-page-languages.php"]) == 0 {
		t.Fatal("languages are not linked to native portable records")
	}
	src.Design.Pages[len(src.Design.Pages)-1].Slug = "nouvel-accueil"
	renamed, err := (Target{}).Compile(src)
	if err != nil || !bytes.Equal(content["acme-content/page-languages.json"], renamed[1].Files["acme-content/page-languages.json"]) {
		t.Fatalf("language identities must be independent of the public address: %v", err)
	}
	src.ProjectID = "different-project"
	if localeIdentity(src, "accueil") == french.Identity {
		t.Fatal("page identity must be isolated across projects")
	}
}

// The switcher keeps its own look and can show codes instead of names.
func TestLanguageSwitcherLookAndCodes(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	n := design.Node{Type: design.NodeLanguageSwitcher, Props: map[string]string{"languageNames": "code", "fontSize": "0.75rem"}}
	src.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français"}}}
	src.Design.Schema = design.AuthoringControlsSchemaVersion
	src.Design.Parts[0].Nodes = append(src.Design.Parts[0].Nodes, n)
	out, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	class := stylecss.Class(n)
	if header := string(out[0].Files["acme/parts/header.html"]); class == "" || !strings.Contains(header, `[studiora_language_switcher names="code" class="`+class+`"]`) {
		t.Errorf("switcher lost its look or its codes: %s", header)
	}
	if css := string(out[0].Files["acme/theme.json"]); !strings.Contains(css, "."+class) || !strings.Contains(css, ".studiora-language-switcher.is-codes") {
		t.Error("the theme has no rules for the switcher")
	}
	if wxr := string(out[1].Files["acme-content/content.xml"]); !strings.Contains(wxr, "English") {
		t.Error("the main language has no name")
	}
}

func TestPagesKeepTheirLanguageWithoutATranslationPlugin(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	src.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "ar", Label: "العربية", Direction: "rtl"}}}
	src.Design.Pages = append(src.Design.Pages, design.Page{
		ID: "ar-home", Slug: "ar-home", Title: "الرئيسية", Status: design.PagePublished, TranslationOf: "home", Language: "ar",
	})
	out, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	theme, wxr := out[0].Files, string(out[1].Files["acme-content/content.xml"])
	if !bytes.Contains(theme["acme/functions.php"], []byte("studiora-page-language.php")) || !bytes.Equal(theme["acme/studiora-page-language.php"], localePage) {
		t.Error("the theme does not set the language of a page")
	}
	english, arabic, _ := strings.Cut(wxr, "<wp:post_name><![CDATA[ar-home]]></wp:post_name>")
	if arabic == "" {
		t.Fatalf("the Arabic page is missing: %.400s", wxr)
	}
	has := func(xml, key, value string) bool {
		_, after, ok := strings.Cut(xml, "<wp:meta_key>"+key+"</wp:meta_key>")
		meta, _, _ := strings.Cut(after, "</wp:meta_value>")
		return ok && strings.Contains(meta, value)
	}
	if !has(arabic, pageLanguageMeta, "ar") || !has(arabic, pageDirectionMeta, "rtl") || !has(arabic, pageHomeMeta, "1") {
		t.Error("the Arabic page does not carry its language, direction and layout")
	}
	if !has(english, pageLanguageMeta, "en") || !has(english, pageDirectionMeta, "ltr") || strings.Contains(english, pageHomeMeta) {
		t.Error("the English pages should be English, left to right, and not a translated home page")
	}
	if !has(arabic, pageGroupMeta, localeIdentity(src, "home")) || !has(arabic, pageLabelMeta, "العربية") {
		t.Error("the language switcher cannot find or name the Arabic version")
	}
	for _, key := range []string{pageGroupMeta, pageLabelMeta, pageLanguageMeta} {
		if !bytes.Contains(localeView, []byte("'"+key+"'")) {
			t.Errorf("the language switcher does not read %s", key)
		}
	}
	for _, key := range []string{pageLanguageMeta, pageDirectionMeta, pageHomeMeta} {
		if !bytes.Contains(localePage, []byte("'"+key+"'")) {
			t.Errorf("the theme does not read %s", key)
		}
	}
}

func TestLivePreviewKnowsTheLanguageOfEachPage(t *testing.T) {
	src := liveSource(t, project.KindSite, true)
	src.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "ar", Label: "العربية", Direction: "rtl"}}}
	src.Design.Pages = append(src.Design.Pages, design.Page{
		ID: "ar-home", Slug: "ar-home", Title: "الرئيسية", Status: design.PagePublished, TranslationOf: "home", Language: "ar",
	})
	bundle, err := compileLiveContent(src)
	if err != nil {
		t.Fatal(err)
	}
	var content liveContent
	for _, raw := range bundle.Files {
		if err := json.Unmarshal(raw, &content); err != nil {
			t.Fatal(err)
		}
	}
	home, arabic := content.Pages[0].Language, content.Pages[len(content.Pages)-1].Language
	if home == nil || arabic == nil || home.Group != arabic.Group || arabic.Tag != "ar" || arabic.Direction != "rtl" || !arabic.Home || home.Home {
		t.Fatalf("languages in the live preview: %+v and %+v", home, arabic)
	}
}

func TestSingleLocaleExportDoesNotRequireLanguageTools(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	out, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if len(out[0].Files["acme/studiora-locales.php"]) != 0 || len(out[0].Files["acme/studiora-page-language.php"]) != 0 || len(out[1].Files["acme-content/assign-page-languages.php"]) != 0 {
		t.Fatal("a single language project does not need the handoff")
	}
}

func TestPortablePagesKeepSameTitleAsSeparateImportRecords(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	src.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français"}}}
	src.Design.Pages[0].Title = "Admissions"
	src.Design.Pages = append(src.Design.Pages,
		design.Page{ID: "admissions-fr", Slug: "admissions-fr", Title: "Admissions", Language: "fr", TranslationOf: src.Design.Pages[0].ID, Status: design.PagePublished},
		design.Page{ID: "admissions-draft", Slug: "admissions-draft", Title: "Admissions", Status: design.PageDraft},
	)
	read := func() map[string]wxrItem {
		t.Helper()
		out, err := (Target{}).Compile(src)
		if err != nil {
			t.Fatal(err)
		}
		var file struct {
			Items []struct {
				Title  string `xml:"title"`
				Slug   string `xml:"post_name"`
				Date   string `xml:"post_date"`
				GMT    string `xml:"post_date_gmt"`
				Type   string `xml:"post_type"`
				Status string `xml:"status"`
			} `xml:"channel>item"`
		}
		if err := xml.Unmarshal(out[1].Files["acme-content/content.xml"], &file); err != nil {
			t.Fatal(err)
		}
		pages := map[string]wxrItem{}
		dates := map[string]string{}
		for _, item := range file.Items {
			if item.Type != "page" || item.Title != "Admissions" {
				continue
			}
			// WordPress Importer's stock duplicate lookup uses title, date and post type.
			if prior, exists := dates[item.Date]; exists {
				t.Fatalf("stock importer conflates %q and %q on %s", prior, item.Slug, item.Date)
			}
			if item.Date == "" || item.Date != item.GMT {
				t.Fatalf("nonportable timestamp for %q: %q / %q", item.Slug, item.Date, item.GMT)
			}
			dates[item.Date] = item.Slug
			pages[item.Slug] = wxrItem{Date: item.Date, Status: item.Status}
		}
		if len(pages) != 3 || pages["admissions-draft"].Status != "draft" {
			t.Fatalf("lost editable pages or draft status: %v", pages)
		}
		return pages
	}
	before := read()
	first, last := 0, len(src.Design.Pages)-1
	src.Design.Pages[first], src.Design.Pages[last] = src.Design.Pages[last], src.Design.Pages[first]
	for slug, item := range read() {
		if before[slug].Date != item.Date {
			t.Fatalf("reordering changed the import timestamp for %q", slug)
		}
	}
}
