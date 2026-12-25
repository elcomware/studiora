package html

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/form"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestStaticFormsOpenTheVisitorsEmail(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = []design.Node{{Type: design.NodeForm, Props: map[string]string{"text": "Send", "formEmail": "hello@example.org", "formName": `Sign "up"`}, Children: []design.Node{
		{Type: design.NodeFormField, Props: map[string]string{"text": "Name & title", "fieldRequired": "true", "fieldHelp": "As on your card"}},
		{Type: design.NodeFormField, Props: map[string]string{"text": "Message", "fieldType": design.FieldLong}},
		{Type: design.NodeFormField, Props: map[string]string{"text": "I agree", "fieldType": design.FieldAgree}},
	}}}
	doc := d.ForWrite()
	src := ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite}
	compile := func(preview bool) (string, bool) {
		src.Preview = preview
		got, err := (Target{}).Compile(src)
		if err != nil {
			t.Fatal(err)
		}
		return string(got[0].Files["proof/index.html"]), len(got[0].Files["proof/"+form.Script]) > 0
	}
	contains := func(where, page string, wanted ...string) {
		t.Helper()
		for _, want := range wanted {
			if !strings.Contains(page, want) {
				t.Errorf("%s misses %q", where, want)
			}
		}
	}
	site, script := compile(false)
	contains("the site", site, `action="mailto:hello@example.org" method="post" enctype="text/plain" data-subject="Sign &#34;up&#34;"`,
		`<label class="studiora-field-label" for="studiora-field-1">Name &amp; title</label><input type="text" maxlength="300" id="studiora-field-1" name="Name &amp; title" required aria-describedby="studiora-field-1-help"><p class="studiora-field-help" id="studiora-field-1-help">As on your card</p>`,
		`<textarea rows="5" maxlength="1500" id="studiora-field-2"`, `<input type="checkbox" id="studiora-field-3" name="I agree"><label`,
		`<button type="submit" class="button is-fill">Send</button>`, form.WordsIn("en").Mail, form.Script)
	if !script || strings.Contains(site, "data-studiora") {
		t.Error("the site needs the script and no editing marks")
	}
	canvas, script := compile(true)
	contains("the canvas", canvas, `data-studiora-text="text">Name &amp; title</div>`, `data-studiora-text="fieldHelp">As on your card</p>`, `<span data-studiora-text="text">Send</span>`)
	if script || strings.Contains(canvas, "<form") || strings.Contains(canvas, "mailto:hello") {
		t.Error("the canvas must not send")
	}

	delete(doc.Pages[0].Nodes[0].Props, "formEmail")
	if site, script = compile(false); script || strings.Contains(site, "<form") || !strings.Contains(site, form.WordsIn("en").Closed) {
		t.Error("a form with nowhere to send to should say so")
	}
	src.Preview = false
	told := false
	for _, issue := range (Target{}).Compatibility(src) {
		told = told || issue.Code == "form-static-email" && strings.Contains(issue.Message, "no email address")
	}
	if !told {
		t.Error("the export report does not mention the missing address")
	}
}
