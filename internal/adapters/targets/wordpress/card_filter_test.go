package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestCardFilterTravelsOnNativeBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	before, err := (Target{}).Compile(ports.Source{Design: d, Slug: "proof", Kind: project.KindSite})
	if err != nil {
		t.Fatal(err)
	}
	if len(before[0].Files["proof/"+cardfilter.Script]) > 0 || strings.Contains(string(before[0].Files["proof/theme.json"]), "studiora-filter") {
		t.Fatal("an ordinary export gained the card filter")
	}
	button := design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Join", "url": "https://example.org/", "filterLabels": "Events"}}
	group := design.Node{Type: design.NodeGroup, Props: map[string]string{"filterCards": "true"}, Children: []design.Node{
		{Type: design.NodeParagraph, Props: map[string]string{"text": "Tour", "filterLabels": "Guides"}}, button}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, group)
	doc := d.ForWrite()
	w := &blockWriter{doc: &doc}
	w.node(group)
	for _, class := range []string{"studiora-filter", cardfilter.Class(button), cardfilter.Class(group.Children[0])} {
		if !strings.Contains(w.b.String(), class) {
			t.Errorf("blocks miss %q: %s", class, w.b.String())
		}
	}
	got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite})
	if err != nil {
		t.Fatal(err)
	}
	files := got[0].Files
	if len(files["proof/"+cardfilter.Script]) == 0 || !strings.Contains(string(files["proof/functions.php"]), cardfilter.Script) ||
		!strings.Contains(string(files["proof/theme.json"]), "studiora-filter-buttons") {
		t.Error("the theme misses the filter's script or styles")
	}
}
