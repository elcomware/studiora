//go:build e2e

package e2e

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	statichtml "studiora/internal/adapters/targets/html"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func serveShapeDivider(t *testing.T) http.HandlerFunc {
	t.Helper()
	const name = "shape-divider"
	raw, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var doc design.Document
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatal(err)
	}
	doc.Pages[0].Nodes = []design.Node{
		{Type: design.NodeGroup, Props: map[string]string{
			"tag": "section", "anchor": "upper-surface", "background": "base", "background@mobile": "accent", "background@tablet": "contrast",
		}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "An upper section"}}}},
		{Type: design.NodeSeparator, Props: map[string]string{"dividerKind": "shape", "dividerShape": "cloud"}},
		{Type: design.NodeGroup, Props: map[string]string{
			"tag": "section", "anchor": "lower-surface", "background": "muted", "background@desktop": "accent",
		}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "A lower section"}}}},
		{Type: design.NodeSeparator, Props: map[string]string{
			"dividerKind": "shape", "dividerShape": "wave", "boxHeight@desktop": "109px", "boxHeight@tablet": "73px", "boxHeight@mobile": "33px",
		}},
		{Type: design.NodeSeparator, Props: map[string]string{
			"dividerKind": "shape", "dividerShape": "arch", "boxHeight": "48px", "boxHeight@mobile": "24px",
		}},
	}
	bundles, err := (statichtml.Target{}).Compile(ports.Source{Design: &doc, Slug: name, Kind: project.KindSite})
	if err != nil || len(bundles) != 1 {
		t.Fatalf("compile shape divider fixture: got %d bundles, %v", len(bundles), err)
	}
	return func(w http.ResponseWriter, r *http.Request) {
		entry := strings.TrimPrefix(r.URL.Path, "/__e2e__/shape-divider/")
		switch entry {
		case "":
			entry = "index.html"
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
		case statichtml.Stylesheet:
			w.Header().Set("Content-Type", "text/css; charset=utf-8")
		default:
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(bundles[0].Files[name+"/"+entry])
	}
}
