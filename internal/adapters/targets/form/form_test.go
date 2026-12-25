package form

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestClassesNameWhatTheStylesAndThePluginRead(t *testing.T) {
	n := design.Node{Type: design.NodeForm, Props: map[string]string{"formStyle": "line"}}
	field := design.Node{Type: design.NodeFormField, Props: map[string]string{"fieldRequired": "true"}}
	if got := Classes(n); got != "studiora-form is-form-line" || !Uses(n) || Uses(field) {
		t.Errorf("a form has the classes %q", got)
	}
	if got := FieldClasses(field); got != "studiora-field is-field-text is-required" {
		t.Errorf("a field has the classes %q", got)
	}
	css := CSS("#111", "#fff")
	if strings.Contains(css, "$") {
		t.Error("a colour is left open")
	}
	for _, class := range []string{Body, Label, Help, Note, Ready} {
		if !strings.Contains(css, "."+class) {
			t.Errorf("no style for %s", class)
		}
	}
}

func TestVisitorsReadTheirOwnLanguage(t *testing.T) {
	english := WordsIn("en-GB")
	for _, language := range []string{"fr-CA", "es", "pt-BR", "AR"} {
		if words := WordsIn(language); words == english || words.Closed == "" || words.Mail == "" {
			t.Errorf("%s has no words of its own", language)
		}
	}
	if WordsIn("xx") != english {
		t.Error("an unknown language should read English")
	}
}
