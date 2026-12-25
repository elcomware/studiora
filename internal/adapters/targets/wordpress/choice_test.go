package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/choice"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestChoicesStayNativeTextBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = []design.Node{
		{Type: design.NodeChoice, Props: map[string]string{"text": "How much?", "choiceName": "amount", "choiceColor": d.Tokens.Base.Text}, Children: []design.Node{
			{Type: design.NodeChoiceOption, Props: map[string]string{"text": "£10", "value": "10", "chosen": "true"}},
			{Type: design.NodeChoiceOption, Props: map[string]string{"text": "Other"}},
		}},
		{Type: design.NodeButton, Props: map[string]string{"text": "Give", "url": "https://example.com/", "sendChoices": "true", "style": "outline"}},
	}
	doc := d.ForWrite()
	w := &blockWriter{doc: &doc}
	w.nodes(doc.Pages[0].Nodes)
	markup := w.b.String()
	checkBlocks(t, "choice", markup)
	for _, want := range []string{
		"studiora-choice studiora-name-amount", `<!-- wp:list-item {"className":"studiora-value-10 is-chosen"} --><li class="studiora-value-10 is-chosen">£10</li>`,
		`<!-- wp:list-item --><li>Other</li>`, `<div class="wp-block-button is-style-outline studiora-sends-choices">`,
	} {
		if !strings.Contains(markup, want) {
			t.Errorf("missing %q from %s", want, markup)
		}
	}
	got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite})
	if err != nil {
		t.Fatal(err)
	}
	files := got[0].Files
	if len(files["proof/"+choice.Script]) == 0 || !strings.Contains(string(files["proof/functions.php"]), choice.Script) || !strings.Contains(string(files["proof/theme.json"]), choice.Options) {
		t.Error("the theme misses the script or the styles of choices")
	}
}
