//go:build e2e

package e2e

import (
	"encoding/json"
	"net/http"
	"path"
	"strings"
	"testing"

	statichtml "studiora/internal/adapters/targets/html"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func serveVisitorListRuntime(t *testing.T) http.HandlerFunc {
	t.Helper()
	const root = "visitor-list-runtime"
	raw, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var doc design.Document
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatal(err)
	}
	item := func(title, rich, key, label string) design.Node {
		return design.Node{Type: design.NodeListItem, Props: map[string]string{"text": title, "rich": rich, "visitorCategoryKey": key, "visitorCategoryLabel": label}}
	}
	list := func(anchor string, nodes ...design.Node) design.Node {
		return design.Node{Type: design.NodeList, Props: map[string]string{"anchor": anchor, "ordered": "true", "start": "9", "reversed": "true",
			"visitorSearch": "true", "visitorCategories": "true", "visitorInitials": "true", "visitorBatch": "2"}, Children: nodes}
	}
	first := item("École et dessin", `<a href="#details">École et dessin</a>`, "courses", "Formations")
	first.Children = []design.Node{{Type: design.NodeList, Children: []design.Node{item("Détail arqué", "", "", "")}}}
	french := list("guides", first,
		item("Événements", "", "events", "Événements"),
		item("Atlas", "", "courses", "Formations"),
		item("Équipe", "", "courses", "Formations"),
	)
	other := list("shops", item("Pain", "", "bakery", "Boulangerie"), item("Bureau", "", "office", "Bureaux"), item("Marché", "", "", ""))
	doc.Pages[0].Nodes = append(doc.Pages[0].Nodes, french, other)
	doc.Site = &design.Site{Language: "fr", Direction: "ltr", Locales: []design.ContentLocale{{Tag: "ar-EG", Label: "العربية", Direction: "rtl"}}}
	doc.Pages = append(doc.Pages, design.Page{
		ID: "arabic-home", Title: "أدلّة", Slug: "guides", Language: "ar-EG", TranslationOf: doc.Pages[0].ID, Status: design.PagePublished,
		Nodes: []design.Node{list("arabic-guides",
			item("أَلْبُوم المكتبة", "", "library", "المكتبة"),
			item("التَّعْلِيم والتدريب", "", "training", "التدريب"),
			item("مـواعيد", "", "events", "فعاليات"),
			item("الأخبار", "", "", ""),
		)},
	})
	// Two authoring scopes can compose the same ID on an exported page.
	doc.Parts[0].Nodes = append(doc.Parts[0].Nodes, design.Node{Type: design.NodeHeading,
		Props: map[string]string{"anchor": "repeat", "text": "Repeated hub", "level": "2"}})
	for i := range doc.Pages {
		if doc.Pages[i].Slug == "contact" {
			doc.Pages[i].Nodes = append(doc.Pages[i].Nodes, list("repeat", item("One", "", "", ""), item("Two", "", "", ""), item("Three", "", "", "")))
		}
	}
	ready := doc.ForWrite()
	bundles, err := (statichtml.Target{}).Compile(ports.Source{Design: &ready, Slug: root, Kind: project.KindSite})
	if err != nil || len(bundles) != 1 {
		t.Fatalf("compile standalone native lists: got %d bundles, %v", len(bundles), err)
	}
	files := bundles[0].Files
	return func(w http.ResponseWriter, r *http.Request) {
		entry := strings.TrimPrefix(r.URL.Path, "/__e2e__/visitor-list-runtime/")
		if entry == "" || strings.HasSuffix(entry, "/") {
			entry += "index.html"
		}
		raw, ok := files[root+"/"+entry]
		kind := map[string]string{".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8"}[path.Ext(entry)]
		if !ok || kind == "" || r.Method != http.MethodGet {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", kind)
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(raw)
	}
}
