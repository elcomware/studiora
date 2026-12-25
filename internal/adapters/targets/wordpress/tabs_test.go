package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/tabs"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestTabsStayNativeDetailsBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = []design.Node{{Type: design.NodeTabs, Props: map[string]string{"tabsPlacement": "side", "tabsColor": d.Tokens.Base.Text}, Children: []design.Node{
		{Type: design.NodeTab, Props: map[string]string{"text": "Hours"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Nine to five"}}}},
		{Type: design.NodeTab, Props: map[string]string{"text": "Prices"}},
	}}}
	doc := d.ForWrite()
	w := &blockWriter{doc: &doc}
	w.node(doc.Pages[0].Nodes[0])
	markup := w.b.String()
	checkBlocks(t, "tabs", markup)
	for _, want := range []string{`<!-- wp:details {"className":"studiora-tab","showContent":true} -->`, `<details class="wp-block-details studiora-tab"><summary>Prices</summary>`, "studiora-tabs is-tabs-side"} {
		if !strings.Contains(markup, want) {
			t.Errorf("missing %q from %s", want, markup)
		}
	}
	got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite})
	if err != nil {
		t.Fatal(err)
	}
	files := got[0].Files
	if len(files["proof/"+tabs.Script]) == 0 || !strings.Contains(string(files["proof/functions.php"]), tabs.Script) || !strings.Contains(string(files["proof/theme.json"]), "studiora-tab-list") {
		t.Error("the theme misses the script or the styles of tabs")
	}
}
