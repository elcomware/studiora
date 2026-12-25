package html

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/tabs"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestTabsAreSectionsOnTheSiteAndFinishedInThePreview(t *testing.T) {
	tab := func(name, open string) design.Node {
		return design.Node{Type: design.NodeTab, Props: map[string]string{"text": name, "open": open},
			Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "In " + name}}}}
	}
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = []design.Node{{Type: design.NodeTabs, Children: []design.Node{tab("Food & drink", ""), tab("Rooms", "true")}}}
	doc := d.ForWrite()
	compile := func(preview bool) (string, bool) {
		got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite, Preview: preview})
		if err != nil {
			t.Fatal(err)
		}
		return string(got[0].Files["proof/index.html"]), len(got[0].Files["proof/"+tabs.Script]) > 0
	}
	site, script := compile(false)
	for _, want := range []string{`<details class="studiora-tab"><summary>Food &amp; drink</summary>`, `<details class="studiora-tab" open><summary>Rooms</summary>`, tabs.Script} {
		if !strings.Contains(site, want) {
			t.Errorf("the site misses %q", want)
		}
	}
	if !script || strings.Contains(site, "data-studiora") {
		t.Error("the site needs the script and no editing marks")
	}
	canvas, script := compile(true)
	at := `data-studiora="page:` + doc.Pages[0].ID + `/0/0"`
	panel := strings.Index(canvas, `<div class="studiora-tab" `+at+` hidden>`)
	label := strings.Index(canvas, `aria-selected="false" data-studiora-tab `+at)
	if script || panel < 0 || label < panel {
		t.Errorf("the canvas should find the panel before its label (%d, %d), without a script", panel, label)
	}
	if !strings.Contains(canvas, `<span data-studiora-text="text">Rooms</span>`) {
		t.Error("a tab's name cannot be written on the canvas")
	}
}
