package html

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/choice"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestChoicesAreNativeRadioButtons(t *testing.T) {
	ask := func(name string) design.Node {
		return design.Node{Type: design.NodeChoice, Props: map[string]string{"text": "How often?", "choiceName": name}, Children: []design.Node{
			{Type: design.NodeChoiceOption, Props: map[string]string{"text": "One-off & now"}},
			{Type: design.NodeChoiceOption, Props: map[string]string{"text": "Monthly", "value": "monthly", "chosen": "true"}},
		}}
	}
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = []design.Node{ask("frequency"), ask("other"), {Type: design.NodeButton, Props: map[string]string{"text": "Give", "url": "https://example.com/", "sendChoices": "true"}}}
	doc := d.ForWrite()
	compile := func(preview bool) (string, bool) {
		got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite, Preview: preview})
		if err != nil {
			t.Fatal(err)
		}
		return string(got[0].Files["proof/index.html"]), len(got[0].Files["proof/"+choice.Script]) > 0
	}
	site, script := compile(false)
	for _, want := range []string{
		`data-choice="frequency"`, `<legend class="studiora-choice-label">How often?</legend>`,
		`name="studiora-choice-1" value="One-off &amp; now"><span>`, `name="studiora-choice-2" value="monthly" checked><span>Monthly`,
		"studiora-sends-choices", choice.Script,
	} {
		if !strings.Contains(site, want) {
			t.Errorf("the site misses %q", want)
		}
	}
	if !script || strings.Contains(site, "data-studiora") {
		t.Error("the site needs the script and no editing marks")
	}
	canvas, _ := compile(true)
	for _, want := range []string{`<span data-studiora-text="text">Monthly</span></div>`, `data-studiora-text="text">How often?</legend>`, `data-studiora="page:` + doc.Pages[0].ID + `/0/1"`} {
		if !strings.Contains(canvas, want) {
			t.Errorf("the canvas misses %q", want)
		}
	}
	if strings.Contains(canvas, choice.Script) {
		t.Error("the canvas runs no scripts")
	}
}
