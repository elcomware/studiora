package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestSectionsOfOtherLanguagesHide(t *testing.T) {
	section := design.Node{Type: design.NodeGroup, Languages: []string{design.InOriginal, "fr-CA"}}
	if got := SectionLanguagesClass(section); got != "studiora-only studiora-in-original studiora-in-fr-ca" {
		t.Errorf("class %q", got)
	}
	d := design.Document{Site: &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr-CA", Label: "Français", OnPage: true}, {Tag: "de", Label: "Deutsch"}}}, Pages: []design.Page{{ID: "home", Nodes: []design.Node{{Type: design.NodeGroup}}}}}
	if SectionLanguagesClass(d.Pages[0].Nodes[0])+SectionLanguagesCSS(&d) != "" {
		t.Error("a page whose sections all show in every language gets rules")
	}
	d.Pages[0].Nodes[0] = section
	whole := d.WithoutPageLanguages()
	css := SectionLanguagesCSS(&whole)
	for _, want := range []string{`html[lang="fr-CA" i] body`, ":not(.studiora-in-fr-ca) {", `html:not([lang="fr-CA" i]) body`, ":not(.studiora-in-original) {"} {
		if !strings.Contains(css, want) {
			t.Errorf("the rules lack %s:\n%s", want, css)
		}
	}
	if strings.Contains(css, `"de"`) {
		t.Error("a language with separate pages gets a rule")
	}
}
