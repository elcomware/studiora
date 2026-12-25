package wordpress

import (
	"bytes"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/form"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestFormsStayNativeTextBlocksWithDeliveryApart(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = []design.Node{{Type: design.NodeForm, Props: map[string]string{"text": "Join us", "formName": "Sign up", "formThanks": "Welcome", "formEmail": "private@example.org", "formStyle": "filled"}, Children: []design.Node{
		{Type: design.NodeFormField, Props: map[string]string{"text": "Name & title", "fieldRequired": "true", "fieldHelp": "As on your card"}},
		{Type: design.NodeChoice, Props: map[string]string{"text": "How often?", "choiceName": "often"}, Children: []design.Node{
			{Type: design.NodeChoiceOption, Props: map[string]string{"text": "Once"}}, {Type: design.NodeChoiceOption, Props: map[string]string{"text": "Monthly"}},
		}},
	}}}
	doc := d.ForWrite()
	w := &blockWriter{doc: &doc, language: "fr"}
	w.nodes(doc.Pages[0].Nodes)
	markup := w.b.String()
	checkBlocks(t, "form", markup)
	for _, want := range []string{
		`"className":"studiora-form is-form-filled"`, `"metadata":{"name":"Sign up"}`, form.WordsIn("fr").Closed,
		`<div class="wp-block-group studiora-field is-field-text is-required">`, `<p class="studiora-field-label">Name &amp; title</p>`,
		`<p class="studiora-field-help">As on your card</p>`, "studiora-name-often", `<p class="studiora-form-submit">Join us</p>`, `<p class="studiora-form-thanks">Welcome</p>`,
	} {
		if !strings.Contains(markup, want) {
			t.Errorf("missing %q from %s", want, markup)
		}
	}
	if strings.Contains(markup, "<form") || strings.Contains(markup, "<input") {
		t.Error("the content must not hold controls that cannot send")
	}

	got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 3 || !bytes.Contains(got[2].Files["studiora-contact/studiora-contact.php"], []byte("/forms.php")) || !bytes.Equal(got[2].Files["studiora-contact/forms.php"], formsPlugin) {
		t.Fatal("the export has no plugin that delivers the form")
	}
	if !bytes.Contains(got[0].Files["proof/theme.json"], []byte(form.Label)) {
		t.Error("the theme misses the styles of forms")
	}
	for _, bundle := range got {
		for name, data := range bundle.Files {
			if bytes.Contains(data, []byte("private@example.org")) {
				t.Errorf("%s shows the address meant for a static site", name)
			}
		}
	}
	// The plugin reads the classes the content carries, and draws the same kinds.
	for _, class := range []string{form.Submit, form.Thanks, form.Note, form.Help, form.Label, form.Body, form.Ready} {
		if !bytes.Contains(formsPlugin, []byte("'"+class+"'")) && !bytes.Contains(formsPlugin, []byte(`"`+class)) {
			t.Errorf("the plugin does not know %s", class)
		}
	}
	for _, kind := range design.Vocabulary[design.NodeFormField].Allowed["fieldType"] {
		if kind != "" && !bytes.Contains(formsPlugin, []byte("'"+kind+"'")) {
			t.Errorf("the plugin does not draw %s", kind)
		}
	}
}
