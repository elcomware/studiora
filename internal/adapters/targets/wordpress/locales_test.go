package wordpress

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"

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

func TestSingleLocaleExportDoesNotRequireLanguageTools(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	out, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if len(out[0].Files["acme/studiora-locales.php"]) != 0 || len(out[1].Files["acme-content/assign-page-languages.php"]) != 0 {
		t.Fatal("a single language project does not need the handoff")
	}
}
