package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// One page that holds every language marks the sections of some of them; pages
// made for each language hold only their own.
func TestSectionsOfSomeLanguages(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Schema = design.SectionLanguagesSchemaVersion
	d.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français", OnPage: true}}}
	paragraph := func(text string, languages ...string) design.Node {
		return design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": text}, Languages: languages}
	}
	home, _ := d.Home()
	for i := range d.Pages {
		if d.Pages[i].ID == home.ID {
			d.Pages[i].Nodes = []design.Node{paragraph("English only", design.InOriginal), paragraph("En français", "fr"), paragraph("Everyone")}
		}
	}
	compiled := func(doc design.Document, inside bool) (string, string) {
		bundles, err := Target{}.Compile(ports.Source{Kind: project.KindSite, Name: "Simple", Slug: "simple", Design: &doc, LanguagesInside: inside})
		if err != nil {
			t.Fatal(err)
		}
		var content, css string
		for _, b := range bundles {
			for name, data := range b.Files {
				if strings.HasSuffix(name, ".xml") {
					content += string(data)
				}
				if strings.HasSuffix(name, assetCSS) {
					css += string(data)
				}
			}
		}
		return content, css
	}
	content, css := compiled(d.WithoutPageLanguages(), true)
	for _, want := range []string{`<p class="studiora-only studiora-in-original">English only`, `"className":"studiora-only studiora-in-fr"`, `<p>Everyone`} {
		if !strings.Contains(content, want) {
			t.Errorf("the page lacks %s", want)
		}
	}
	if !strings.Contains(css, `html[lang="fr" i]`) {
		t.Error("the theme does not hide the sections of other languages")
	}
	content, css = compiled(d.EachLanguage(false), false)
	if strings.Contains(content+css, "studiora-only") || strings.Count(content, "En français") != 1 || strings.Count(content, "English only") != 1 || strings.Count(content, "Everyone") != 2 {
		t.Error("pages for each language do not hold just their own sections")
	}
}
