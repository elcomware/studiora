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
