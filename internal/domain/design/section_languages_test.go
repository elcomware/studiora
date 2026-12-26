package design

import (
	"encoding/json"
	"slices"
	"strings"
	"testing"
)

func sectioned(t *testing.T) Document {
	d := bilingual(t)
	d.Schema = SectionLanguagesSchemaVersion
	group := func(text string, languages ...string) Node {
		return Node{Type: NodeGroup, Props: map[string]string{"anchor": "apply"}, Languages: languages,
			Children: []Node{{Type: NodeParagraph, Props: map[string]string{"text": text}}}}
	}
	home := &d.Pages[slices.IndexFunc(d.Pages, func(p Page) bool { return p.ID == "home" })]
	home.Nodes = []Node{group("Apply", InOriginal), group("Candidature", "fr", "ar"), {Type: NodeParagraph, Props: map[string]string{"text": "Everyone"}}}
	home.Nodes[1].Children[0].Translations = Translations{"ar": {Words: map[string]string{"text": "قدّم"}}}
	return d
}

func TestSectionsShowInTheirLanguages(t *testing.T) {
	d := sectioned(t)
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("sections that never meet may share an anchor: %s", got)
	}
	before, _ := json.Marshal(d)
	split := d.EachLanguage(true)
	if got := issues(t, split); len(got) != 0 {
		t.Fatalf("the split design does not validate: %s", got)
	}
	texts := func(tag string) string {
		page, _ := split.Page(split.PageIn("home", tag))
		var out []string
		anyNode(page.Nodes, func(n Node) bool {
			if n.Prop("text") != "" {
				out = append(out, n.Prop("text"))
			}
			return len(n.Languages) != 0
		})
		return strings.Join(out, "|")
	}
	for tag, want := range map[string]string{"": "Apply|Everyone", "fr": "Candidature|Everyone", "ar": "قدّم|Everyone"} {
		if got := texts(tag); got != want {
			t.Errorf("%q shows %q, want %q", tag, got, want)
		}
	}
	fr := split.PageIn("home", "fr")
	for path, want := range map[string]string{
		"page:" + fr + "/0/0": "page:home/1/0", "page:" + fr + "/1": "page:home/2", "page:" + fr: "page:home",
		"page:home/1": "page:home/2", "page:home/0/0": "page:home/0/0", "page:home/9": "page:home/9",
	} {
		if got := split.OriginPath(path); got != want {
			t.Errorf("%s came from %s, want %s", path, got, want)
		}
	}
	if after, _ := json.Marshal(d); string(after) != string(before) {
		t.Error("the design itself changed")
	}
	// Without another language, visitors still get only the page's own.
	d.Site.Locales = nil
	if page, _ := d.EachLanguage(true).Page("home"); len(page.Nodes) != 2 {
		t.Errorf("the original shows %d sections, want 2", len(page.Nodes))
	}
}

func TestSectionLanguagesAreProtected(t *testing.T) {
	d := sectioned(t)
	d.Schema = TranslationSchemaVersion
	if len(issues(t, d)) == 0 {
		t.Error("an older design holds sections for some languages")
	}
	if got := d.ForWrite().Schema; got != SectionLanguagesSchemaVersion {
		t.Errorf("written with schema %d", got)
	}
	d.Schema = SectionLanguagesSchemaVersion
	d.Pages[0].Nodes[0].Languages = []string{"not a tag"}
	if len(issues(t, d)) == 0 {
		t.Error("anything passes for a language")
	}
	d = sectioned(t)
	for i := range d.Pages {
		if d.Pages[i].ID == "home" {
			d.Pages[i].Nodes[1].Languages = []string{InOriginal, "fr"}
		}
	}
	if len(issues(t, d)) == 0 {
		t.Error("two sections of one page share an anchor")
	}
}

func TestSectionsOfOneLanguageNeedNoTranslation(t *testing.T) {
	d := sectioned(t)
	for tag, want := range map[string]bool{"fr": false, "ar": true} {
		asked := false
		d.eachOriginal(tag, func(_ Translations, _, original string) { asked = asked || original == "Candidature" })
		if asked != want {
			t.Errorf("%s: asked to translate the French section: %v", tag, asked)
		}
		d.eachOriginal(tag, func(_ Translations, _, original string) {
			if original == "Apply" {
				t.Errorf("%s: asked to translate a section it does not show", tag)
			}
		})
	}
}
