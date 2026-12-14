package html

import (
	"path"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestPostPreviewRoutesAndTemplateScope(t *testing.T) {
	doc := loadStarter(t, "simple")
	doc.Templates = append(doc.Templates, design.Template{ID: "single", Name: "Posts", Nodes: []design.Node{
		{Type: design.NodeBreadcrumbs, Props: map[string]string{"home": "Start", "separator": "/"}},
		{Type: design.NodePostTitle, Props: map[string]string{"level": "1"}},
		{Type: design.NodePostDate},
		{Type: design.NodePostImage, Props: map[string]string{"ratio": "4:3"}},
		{Type: design.NodeContent},
	}})
	source := ports.Source{Design: doc, Preview: true}
	bundle := compile(t, source)
	for _, post := range design.SamplePosts {
		name := path.Join(bundle.Root, design.PreviewPosts, post.Slug, "index.html")
		markup := string(bundle.Files[name])
		for _, want := range []string{
			`href="../../studiora.css"`, `href="../../">Start`, `href="../../_posts/">Posts`,
			`aria-current="page">` + post.Title, `datetime="` + post.Date + `"`,
			`class="studiora-post-image studiora-ratio-4-3"`, `data-studiora="template:single/2"`,
			`data-studiora="template:single/4"`, "<p>" + esc(post.Body[0]) + "</p>",
		} {
			if !strings.Contains(markup, want) {
				t.Errorf("%s is missing %q", name, want)
			}
		}
		for _, unwanted := range []string{`data-studiora="page:`, "<img", "<script"} {
			if strings.Contains(markup, unwanted) {
				t.Errorf("%s unexpectedly contains %q", name, unwanted)
			}
		}
	}
	archive := string(bundle.Files[path.Join(bundle.Root, design.PreviewPosts, "index.html")])
	for _, post := range design.SamplePosts {
		if !strings.Contains(archive, `href="../_posts/`+post.Slug+`/">`+post.Title) {
			t.Errorf("index fallback does not link to sample %s", post.Slug)
		}
	}
	source.Preview = false
	for file, data := range compile(t, source).Files {
		if strings.HasPrefix(file, bundle.Root+"/"+design.PreviewPosts+"/") || strings.Contains(string(data), design.SamplePosts[0].Title) {
			t.Errorf("static bundle includes sample posts in %s", file)
		}
	}
}

func TestPostArchivePagesAndRepeatedSelection(t *testing.T) {
	doc := loadStarter(t, "blank")
	pagination := map[string]string{"style": "numbers"}
	doc.Templates = append(doc.Templates, design.Template{ID: "archive", Name: "Post archive", Nodes: []design.Node{
		{Type: design.NodePostList, Props: map[string]string{"layout": "grid", "columns": "3", "count": "2"}, Children: []design.Node{
			{Type: design.NodePostTitle, Props: map[string]string{"link": "true", "anchor": "card-title"}},
		}},
		{Type: design.NodePagination, Props: pagination},
	}})
	for _, style := range []string{"numbers", "prev-next"} {
		t.Run(style, func(t *testing.T) {
			pagination["style"] = style
			if style == "prev-next" {
				tpl := &doc.Templates[len(doc.Templates)-1]
				tpl.Nodes[0].Children = append(tpl.Nodes[0].Children, tpl.Nodes[1])
				tpl.Nodes = tpl.Nodes[:1]
			}
			bundle := compile(t, ports.Source{Design: doc, Preview: true})
			first := string(bundle.Files[path.Join(bundle.Root, design.PreviewPosts, "index.html")])
			second := string(bundle.Files[path.Join(bundle.Root, design.PreviewPosts, "page", "2", "index.html")])
			if strings.Count(first, `data-studiora="template:archive/0/0"`) != 2 || strings.Count(first, `id="card-title"`) != 1 {
				t.Error("two repeated cards must select the same authored node and have only one fragment ID")
			}
			if strings.Contains(first, design.SamplePosts[2].Title) || !strings.Contains(second, design.SamplePosts[2].Title) ||
				strings.Contains(second, design.SamplePosts[0].Title) {
				t.Error("pagination did not slice the preview posts by the authored query count")
			}
			forward, back := `>2</a>`, `>1</a>`
			if style == "prev-next" {
				forward, back = `>Next</a>`, `>Previous</a>`
				if strings.Count(first, `data-studiora="template:archive/0/1"`) != 1 ||
					!strings.Contains(first, `</ul><nav class="studiora-pagination"`) {
					t.Error("query child pagination did not render once after the rows at its authored path")
				}
			}
			if !strings.Contains(first, `href="../_posts/page/2/"`+forward) || !strings.Contains(second, `href="../../../_posts/"`+back) {
				t.Error("pagination links do not lead to the adjacent preview routes")
			}
		})
	}
}

func TestPostArchivePagersBelongToTheirLists(t *testing.T) {
	query := func(count, anchor string, pager bool) design.Node {
		n := design.Node{Type: design.NodePostList, Props: map[string]string{"count": count, "anchor": anchor},
			Children: []design.Node{{Type: design.NodePostTitle}}}
		if pager {
			n.Children = append(n.Children, design.Node{Type: design.NodePagination, Props: map[string]string{"style": "prev-next"}})
		}
		return n
	}
	for _, firstPager := range []bool{false, true} {
		name := "only_adjacent_pager"
		if firstPager {
			name = "direct_and_adjacent_pagers"
		}
		t.Run(name, func(t *testing.T) {
			doc := loadStarter(t, "blank")
			firstCount := "3"
			if firstPager {
				firstCount = "2"
			}
			doc.Templates = append(doc.Templates, design.Template{ID: "archive", Name: "Post archive", Nodes: []design.Node{
				query(firstCount, "first-query", firstPager), query("1", "second-query", false), {Type: design.NodePagination},
			}})
			bundle := compile(t, ports.Source{Design: doc, Preview: true})
			prefix := design.PreviewPosts + "/"
			pageOne := string(bundle.Files[path.Join(bundle.Root, prefix, "index.html")])
			secondRoute := prefix + "page/2/"
			thirdRoute := prefix + "page/3/"
			if firstPager {
				secondRoute = prefix + "query/2/page/2/"
				thirdRoute = prefix + "query/2/page/3/"
				firstQueryPage := string(bundle.Files[path.Join(bundle.Root, prefix, "page/2/index.html")])
				if !strings.Contains(pageOne, `href="../_posts/page/2/">Next`) ||
					!strings.Contains(firstQueryPage, design.SamplePosts[2].Title) {
					t.Error("the first query's own pager did not render its second page")
				}
			}
			if !strings.Contains(pageOne, `data-studiora="template:archive/2"`) ||
				!strings.Contains(pageOne, `href="../`+secondRoute+`">2`) ||
				!strings.Contains(pageOne, `href="../`+thirdRoute+`">3`) {
				t.Error("the adjacent pager did not link to both pages of the second query")
			}
			for i, route := range []string{secondRoute, thirdRoute} {
				markup := string(bundle.Files[path.Join(bundle.Root, route, "index.html")])
				first, second, found := strings.Cut(markup, `id="second-query"`)
				if !found || !strings.Contains(first, design.SamplePosts[0].Title) ||
					!strings.Contains(second, design.SamplePosts[i+1].Title) || strings.Contains(second, design.SamplePosts[0].Title) {
					t.Errorf("%s did not page the second query independently", route)
				}
			}
		})
	}
}

func TestArchiveFallbackWithoutContentRendersInsideMain(t *testing.T) {
	for _, kind := range []string{"empty", "regions-only", "with-main"} {
		t.Run(kind, func(t *testing.T) {
			doc := loadStarter(t, "simple")
			for i := range doc.Templates {
				if doc.Templates[i].ID != "index" {
					continue
				}
				tpl := &doc.Templates[i]
				switch kind {
				case "empty":
					tpl.Nodes = nil
				case "regions-only":
					tpl.Nodes = []design.Node{tpl.Nodes[0], tpl.Nodes[len(tpl.Nodes)-1]}
				case "with-main":
					tpl.Nodes[1] = design.Node{Type: design.NodeHeading, Props: map[string]string{"text": "Authored index heading"}}
				}
			}
			bundle := compile(t, ports.Source{Design: doc, Preview: true})
			markup := string(bundle.Files[path.Join(bundle.Root, design.PreviewPosts, "index.html")])
			start := strings.Index(markup, `<main id="main"`)
			list := strings.Index(markup, `<ul class="studiora-post-list">`)
			end := strings.Index(markup, "</main>")
			if start < 0 || list <= start || end <= list || strings.Count(markup, "<main ") != 1 {
				t.Fatal("fallback sample post list is not inside the main landmark")
			}
			if kind != "empty" && (strings.Index(markup, "</header>") > start || strings.Index(markup, "<footer") < end) {
				t.Error("the main landmark must stay between the header and footer")
			}
			if kind == "with-main" && !strings.Contains(markup[start:list], `data-studiora="template:index/1">Authored index heading`) {
				t.Error("the default sample list did not follow authored content at its original template path")
			}
			for _, post := range design.SamplePosts {
				if !strings.Contains(markup[list:end], `href="../_posts/`+post.Slug+`/"`) {
					t.Errorf("missing sample link for %s", post.Slug)
				}
			}
		})
	}
}

func TestPostPreviewReportsCoRenderedAnchorCollisions(t *testing.T) {
	doc := loadStarter(t, "simple")
	part := &doc.Parts[0]
	part.Nodes[0].Props["anchor"] = "shared-post-preview"
	for _, id := range []string{"archive", "single"} {
		doc.Templates = append(doc.Templates, design.Template{ID: id, Name: id, Nodes: []design.Node{
			{Type: design.NodePart, Props: map[string]string{"ref": part.ID}},
			{Type: design.NodeHeading, Props: map[string]string{"text": "Post template", "anchor": "shared-post-preview"}},
		}})
	}
	source := ports.Source{Design: doc, Preview: true}
	bundle := compile(t, source)
	for _, route := range []string{"index.html", design.SamplePosts[0].Slug + "/index.html"} {
		markup := string(bundle.Files[path.Join(bundle.Root, design.PreviewPosts, route)])
		if strings.Count(markup, `id="shared-post-preview"`) != 2 {
			t.Fatalf("%s did not preserve the authored anchors", route)
		}
	}
	issues := (Target{}).Compatibility(source)
	for _, kind := range []string{"archive", "single"} {
		found := false
		for _, issue := range issues {
			if issue.Path == "template:"+kind+"/1" && strings.Contains(issue.Message, "part:"+part.ID+"/0") {
				found = true
			}
		}
		if !found {
			t.Errorf("missing collision for the %s preview: %v", kind, issues)
		}
	}
	source.Preview = false
	if issues := (Target{}).Compatibility(source); len(issues) != 0 {
		t.Errorf("post preview collisions leaked into static compatibility: %v", issues)
	}
}
