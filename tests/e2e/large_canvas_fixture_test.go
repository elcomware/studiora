//go:build e2e

package e2e

import (
	"encoding/json"
	"fmt"
	"net/http"
	"path/filepath"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/presentation/desktop"
)

// Only the isolated browser test server has this fixture route. It prepares
// data through the same native service and validation as ordinary edits.
func largeCanvasSeed(parent string, api *desktop.API) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		project := r.URL.Query().Get("fixture")
		pages := map[string]int{"large-canvas-300": 300, "large-canvas-1000": 1000, "perf-canvas-300": 300, "perf-canvas-1000": 1000}[project]
		if r.Method != http.MethodPost || pages == 0 {
			http.NotFound(w, r)
			return
		}
		dir := filepath.Join(parent, project)
		workspace, err := api.LoadWorkspace(r.Context(), dir)
		if err != nil || workspace.Design == nil {
			http.Error(w, fmt.Sprintf("load fixture: %v", err), http.StatusBadRequest)
			return
		}
		doc := *workspace.Design
		doc.Meta.Description = "Tagline retained across canvas projection."
		for i := range doc.Parts {
			if doc.Parts[i].Area == design.AreaHeader {
				doc.Parts[i].Nodes = append(doc.Parts[i].Nodes, design.Node{Type: design.NodeSiteTagline})
				break
			}
		}
		for i := range doc.Pages {
			if doc.Pages[i].Home {
				doc.Pages[i].Nodes = []design.Node{{Type: design.NodeHeading,
					Props: map[string]string{"text": "Visible home heading", "level": "1", "anchor": "visible-home"}}}
			}
		}
		for i := len(doc.Pages); i < pages; i++ {
			name := fmt.Sprintf("bulk-%d", i)
			nodes := make([]design.Node, 20)
			for j := range nodes {
				nodes[j] = design.Node{Type: design.NodeParagraph, Props: map[string]string{
					"text": strings.Repeat("This belongs to another page. ", 16),
				}}
			}
			nodes[0].Props["anchor"] = "remote-section"
			doc.Pages = append(doc.Pages, design.Page{ID: name, Slug: name, Title: name,
				Status: design.PagePublished, Nodes: nodes})
		}
		doc.Menus[0].Items = append(doc.Menus[0].Items, design.MenuItem{Label: "Link to distant section",
			Page: doc.Pages[len(doc.Pages)-1].ID, Anchor: "remote-section"})
		saved, err := api.SaveDesign(r.Context(), dir, doc)
		if err != nil || !saved.Saved {
			http.Error(w, fmt.Sprintf("save fixture: %+v, %v", saved.Issues, err), http.StatusBadRequest)
			return
		}
		body, err := json.Marshal(doc)
		if err != nil {
			http.Error(w, "fixture encoding failed", http.StatusInternalServerError)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]int{"documentBytes": len(body)})
	}
}
