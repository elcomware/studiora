package s7probe

import (
	"encoding/json"
	"testing"

	"studiora/internal/domain/design"
	embedded "studiora/starters"
)

func TestPostsFixtureAddsOnlyPostTemplates(t *testing.T) {
	raw, err := embedded.Designs.ReadFile("designs/blank.json")
	if err != nil {
		t.Fatal(err)
	}
	var doc design.Document
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatal(err)
	}
	pages, templates := len(doc.Pages), len(doc.Templates)
	Add(&doc)
	if err := doc.Validate(); err != nil {
		t.Fatal(err)
	}
	if len(doc.Pages) != pages || len(doc.Templates) != templates+2 {
		t.Fatal("the sample posts must stay out of the saved pages")
	}
	archive, ok := doc.Template("archive")
	if !ok || archive.Nodes[1].Children[1].Prop("source") != "current" ||
		archive.Nodes[1].Children[1].Prop("columns") != "3" {
		t.Fatalf("missing inherited three-column archive: %+v", archive)
	}
	single, ok := doc.Template("single")
	if !ok || single.Nodes[1].Children[6].Type != design.NodeContent {
		t.Fatalf("missing single-post content slot: %+v", single)
	}
}
