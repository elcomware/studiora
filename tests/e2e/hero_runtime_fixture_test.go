//go:build e2e

package e2e

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	statichtml "studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/slideshow"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func serveHeroRuntime(t *testing.T, custom bool) http.HandlerFunc {
	t.Helper()
	root := "hero-runtime"
	if custom {
		root = "slideshow-nav"
	}
	raw, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var doc design.Document
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatal(err)
	}
	slide := func(title, link, destination string) design.Node {
		return design.Node{Type: design.NodeSlide, Props: map[string]string{"minHeight": "14rem"}, Children: []design.Node{
			{Type: design.NodeHeading, Props: map[string]string{"text": title, "level": "3"}},
			{Type: design.NodeButton, Props: map[string]string{"text": link, "page": destination}},
		}}
	}
	doc.Pages[0].Nodes = append(doc.Pages[0].Nodes, design.Node{
		Type: design.NodeGroup, Props: map[string]string{"tag": "section", "sectionCategory": "hero", "sectionFrame": "stack"},
		Children: []design.Node{
			{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "lead"}, Children: []design.Node{
				{Type: design.NodeHeading, Props: map[string]string{"text": "Our latest work", "level": "2"}},
			}},
			{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{
				{Type: design.NodeSlideshow, Props: map[string]string{"transition": "fade"}, Children: []design.Node{
					slide("First feature", "Read the story", "about"), slide("Second feature", "Meet the team", "contact"),
				}},
			}},
		},
	})
	if custom {
		doc.Site = &design.Site{Language: "ar", Direction: "rtl"}
		section := &doc.Pages[0].Nodes[len(doc.Pages[0].Nodes)-1]
		show := &section.Children[1].Children[0]
		show.Props = map[string]string{
			"arrowPlacement": "bottom-end", "arrowAppearance": "arrow", "indicatorStyle": "numbers",
		}
		show.Children[0].Children = append(show.Children[0].Children, design.Node{
			Type: design.NodeSlideshow, Props: map[string]string{"arrows": "hide", "dots": "hide"},
			Children: []design.Node{slide("Nested first", "Read nested story", "about"), slide("Nested second", "Meet nested team", "contact")},
		})
		doc = doc.ForWrite()
	}
	bundles, err := (statichtml.Target{}).Compile(ports.Source{Design: &doc, Slug: root, Kind: project.KindSite})
	if err != nil || len(bundles) != 1 {
		t.Fatalf("compile standalone hero: got %d bundles, %v", len(bundles), err)
	}
	mediaTypes := map[string]string{
		"":                    "text/html; charset=utf-8",
		statichtml.Stylesheet: "text/css; charset=utf-8",
		slideshow.Script:      "text/javascript; charset=utf-8",
	}
	return func(w http.ResponseWriter, r *http.Request) {
		entry := strings.TrimPrefix(r.URL.Path, "/__e2e__/"+root+"/")
		contentType, ok := mediaTypes[entry]
		if !ok || r.Method != http.MethodGet {
			http.NotFound(w, r)
			return
		}
		if entry == "" {
			entry = "index.html"
		}
		w.Header().Set("Content-Type", contentType)
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(bundles[0].Files[root+"/"+entry])
	}
}
