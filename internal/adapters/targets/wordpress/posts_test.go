package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestPostTemplatesKeepNativeContext(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Templates = append(d.Templates,
		design.Template{ID: "single", Name: "Post", Nodes: []design.Node{
			{Type: design.NodeBreadcrumbs, Props: map[string]string{"home": "From home", "separator": "/", "anchor": "trail"}},
			{Type: design.NodePostTitle, Props: map[string]string{"level": "1", "anchor": "main-title"}},
			{Type: design.NodeContent},
		}},
		design.Template{ID: "archive", Name: "Archive", Nodes: []design.Node{
			{Type: design.NodePageTitle},
			{Type: design.NodePostList, Props: map[string]string{"source": "current", "count": "3"}, Children: []design.Node{
				{Type: design.NodePostTitle, Props: map[string]string{"anchor": "repeated-title", "link": "true"}},
			}},
			{Type: design.NodePagination, Props: map[string]string{"style": "numbers"}},
			{Type: design.NodePostList, Props: map[string]string{"source": "latest", "count": "2", "layout": "grid", "columns": "3"}, Children: []design.Node{
				{Type: design.NodePostImage, Props: map[string]string{"ratio": "4:3"}},
				{Type: design.NodePagination, Props: map[string]string{"style": "prev-next"}},
			}},
		}},
	)
	bundle := compileStarterTheme(t, d)
	files := bundle.Files
	single := string(files["my-site/templates/single.html"])
	archive := string(files["my-site/templates/archive.html"])
	search := string(files["my-site/templates/search.html"])
	for _, want := range []string{"studiora-breadcrumbs", `id="trail"`, `"anchor":"main-title"`, "<!-- wp:post-content "} {
		if !strings.Contains(single, want) {
			t.Errorf("single template lacks %q", want)
		}
	}
	for _, want := range []string{
		`"type":"archive"`, `"inherit":true`, `"inherit":false`, `"perPage":2`,
		`"columnCount":3`, `"aspectRatio":"4 / 3"`, "<!-- wp:query-pagination-numbers ",
		"<!-- wp:query-pagination-previous ", "<!-- wp:query-pagination-next ",
	} {
		if !strings.Contains(archive, want) {
			t.Errorf("archive template lacks %q", want)
		}
	}
	if strings.Contains(archive, "repeated-title") || strings.Contains(archive, `"perPage":3`) {
		t.Error("inherited query emitted ineffective count or repeated IDs")
	}
	if !strings.Contains(search, `"type":"search"`) || strings.Contains(search, `"type":"archive"`) {
		t.Error("search fallback does not use a search query title")
	}
	if !strings.Contains(string(files["my-site/functions.php"]), "render_block_core/html") {
		t.Error("theme lacks the breadcrumb render hook")
	}
	issues := (Target{}).Compatibility(ports.Source{Kind: project.KindTheme, Design: d})
	for owner, field := range map[string]string{"template:archive/1": "count", "template:archive/1/0": "anchor"} {
		found := false
		for _, issue := range issues {
			found = found || issue.Path == owner && strings.Contains(issue.Message, field)
		}
		if !found {
			t.Errorf("missing %s issue at %s: %v", field, owner, issues)
		}
	}
}
