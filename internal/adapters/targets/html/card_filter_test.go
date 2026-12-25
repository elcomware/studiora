package html

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestCardFilterIsStillInThePreviewAndLiveOnTheSite(t *testing.T) {
	card := func(text, labels string) design.Node {
		return design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": text, "filterLabels": labels}}
	}
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeGroup, Props: map[string]string{"filterCards": "true"},
		Children: []design.Node{card("Tour", "Guides"), card("Choir", "Events & more")}})
	doc := d.ForWrite()
	for _, preview := range []bool{true, false} {
		got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite, Preview: preview})
		if err != nil {
			t.Fatal(err)
		}
		page := string(got[0].Files["proof/index.html"])
		if !strings.Contains(page, cardfilter.Class(card("", "Events & more"))) {
			t.Error("a card lost its label")
		}
		if still := strings.Contains(page, `aria-pressed="true">All</span><span>Guides</span><span>Events &amp; more</span>`); still != preview {
			t.Errorf("preview %v shows still buttons: %v", preview, still)
		}
		if live := strings.Contains(page, cardfilter.Script); live == preview {
			t.Errorf("preview %v loads the script: %v", preview, live)
		}
		if shipped := len(got[0].Files["proof/"+cardfilter.Script]) > 0; shipped == preview {
			t.Errorf("preview %v ships the script: %v", preview, shipped)
		}
	}
	// One label gives a visitor nothing to choose between.
	d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1].Children[1].Props["filterLabels"] = "Guides"
	doc = d.ForWrite()
	got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite})
	if err != nil {
		t.Fatal(err)
	}
	if len(got[0].Files["proof/"+cardfilter.Script]) > 0 {
		t.Error("one label still ships the script")
	}
}
