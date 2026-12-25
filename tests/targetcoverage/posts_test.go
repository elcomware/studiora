package targetcoverage

import (
	"path"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/html"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

type postSample struct {
	node              design.Node
	canvas, wordpress []string
}

func postCoverageSamples() map[design.NodeType]postSample {
	sample := design.SamplePosts[0]
	return map[design.NodeType]postSample{
		design.NodePostList: {
			design.Node{Type: design.NodePostList, Props: map[string]string{"layout": "grid", "columns": "3", "source": "latest", "count": "2"},
				Children: []design.Node{{Type: design.NodePostTitle}}},
			[]string{sample.Title, design.SamplePosts[1].Title},
			[]string{"<!-- wp:query ", `"perPage":2`, `"inherit":false`, "<!-- wp:post-template ", `"columnCount":3`},
		},
		design.NodePostTitle: {
			design.Node{Type: design.NodePostTitle, Props: map[string]string{"level": "3", "link": "true"}},
			[]string{"<h3", "studiora-post-title", sample.Title},
			[]string{"<!-- wp:post-title ", `"level":3`, `"isLink":true`},
		},
		design.NodePostDate: {
			design.Node{Type: design.NodePostDate},
			[]string{"<time ", `datetime="` + sample.Date + `"`},
			[]string{"<!-- wp:post-date "},
		},
		design.NodePostAuthor: {
			design.Node{Type: design.NodePostAuthor},
			[]string{"studiora-post-meta", sample.Author},
			[]string{"<!-- wp:post-author ", `"showAvatar":false`},
		},
		design.NodePostExcerpt: {
			design.Node{Type: design.NodePostExcerpt, Props: map[string]string{"words": "13"}},
			[]string{"What changes this season"},
			[]string{"<!-- wp:post-excerpt ", `"excerptLength":13`},
		},
		design.NodePostImage: {
			design.Node{Type: design.NodePostImage, Props: map[string]string{"ratio": "4:3", "link": "true"}},
			[]string{"studiora-ratio-4-3"},
			[]string{"<!-- wp:post-featured-image ", `"isLink":true`, `"aspectRatio":"4 / 3"`},
		},
		design.NodePostCategories: {
			design.Node{Type: design.NodePostCategories},
			[]string{"studiora-post-meta", sample.Categories[0]},
			[]string{"<!-- wp:post-terms ", `"term":"category"`},
		},
		design.NodePostReadMore: {
			design.Node{Type: design.NodePostReadMore, Props: map[string]string{"text": "Vocabulary continue reading"}},
			[]string{"<a ", "Vocabulary continue reading"},
			[]string{"<!-- wp:read-more ", `"content":"Vocabulary continue reading"`},
		},
		design.NodePagination: {
			design.Node{Type: design.NodePagination, Props: map[string]string{"style": "numbers"}},
			[]string{"studiora-pagination"},
			[]string{"<!-- wp:query-pagination ", "<!-- wp:query-pagination-numbers"},
		},
		design.NodeBreadcrumbs: {
			design.Node{Type: design.NodeBreadcrumbs, Props: map[string]string{"home": "Vocabulary start", "separator": "|"}},
			[]string{"<nav", "studiora-breadcrumbs", "Vocabulary start"},
			[]string{"studiora-breadcrumbs"},
		},
	}
}

// S7 post fields need a real single-post or query context. An unconditional
// branch in an ordinary page renderer does not satisfy the preview contract.
func checkS7Vocabulary(t *testing.T, target ports.Target, kind design.NodeType) bool {
	sample, ok := postCoverageSamples()[kind]
	if !ok {
		return false
	}
	src := vocabularySource(t)
	tpl := design.Template{ID: "single", Name: "Post", Nodes: []design.Node{sample.node, {Type: design.NodeContent}}}
	position := "/0"
	page := path.Join(design.PreviewPosts, design.SamplePosts[0].Slug, "index.html")
	switch kind {
	case design.NodePostList, design.NodePagination:
		tpl = design.Template{ID: "archive", Name: "Post archive", Nodes: []design.Node{sample.node}}
		page = path.Join(design.PreviewPosts, "index.html")
		if kind == design.NodePagination {
			tpl.Nodes = append([]design.Node{{Type: design.NodePostList, Props: map[string]string{"source": "latest", "count": "1"},
				Children: []design.Node{{Type: design.NodePostTitle}}}}, sample.node)
			position = "/1"
		}
	}
	src.Design.Templates = append(src.Design.Templates, tpl)
	owner := "template:" + tpl.ID + position
	if reportedNode(target, src, owner, string(kind)) && target.Info().ID != html.ID {
		return true
	}
	src.Preview = target.Info().ID == html.ID
	out := compile(t, target, src)
	wp := isBlockTheme(out, src.Slug)
	want := sample.canvas
	if isDrupal(out, src.Slug) {
		// The posts' elements are reported; breadcrumbs become Twig.
		twig := string(out.files["studiora_"+src.Slug+"/templates/layout/page--studiora-single.html.twig"])
		if kind != design.NodeBreadcrumbs || !strings.Contains(twig, "studiora-breadcrumbs") || !strings.Contains(twig, "[studiora-breadcrumbs|Vocabulary%20start") {
			t.Errorf("%s neither rendered nor reported %s", target.Info().ID, kind)
		}
		return true
	}
	if wp {
		if reported(target, src, owner, string(kind)) {
			return true
		}
		page = path.Join("templates", tpl.ID+".html")
		want = sample.wordpress
	}
	markup := string(out.files[path.Join(src.Slug, page)])
	for _, fragment := range want {
		if !strings.Contains(markup, fragment) {
			t.Errorf("%s did not render %s at %s with %q", target.Info().ID, kind, owner, fragment)
		}
	}
	if kind == design.NodePostList && !wp && strings.Contains(markup, design.SamplePosts[2].Title) {
		t.Error("preview query ignored the authored count")
	}
	if kind == design.NodePostImage && !wp {
		if !hasRule(out.css, "studiora-ratio-4-3", "aspect-ratio: 4 / 3") && !strings.Contains(markup, "aspect-ratio: 4 / 3") {
			t.Error("preview image placeholder did not apply its authored ratio")
		}
		if strings.Contains(markup, "<img ") {
			t.Error("preview post images must use a local placeholder without an image request")
		}
	}
	if kind == design.NodeBreadcrumbs && !wp {
		src.Preview = false
		src.Design.Templates[0].Nodes = append([]design.Node{sample.node}, src.Design.Templates[0].Nodes...)
		src.Design.Pages = append(src.Design.Pages, design.Page{
			ID: "details", Slug: "details", Title: "Vocabulary details", Status: design.PagePublished,
		})
		static := compile(t, target, src)
		markup := string(static.files[path.Join(src.Slug, "details/index.html")])
		if !strings.Contains(markup, "studiora-breadcrumbs") || !strings.Contains(markup, "Vocabulary start") ||
			!strings.Contains(markup, "Vocabulary details") || !strings.Contains(markup, `aria-current="page"`) {
			t.Error("ordinary static pages must render authored breadcrumbs")
		}
	}
	if kind == design.NodePagination && wp {
		end := strings.Index(markup, "<!-- /wp:query -->")
		pagination := strings.Index(markup, "<!-- wp:query-pagination ")
		if pagination < 0 || end < pagination {
			t.Error("native pagination must live inside the same query as its post list")
		}
	}
	return true
}

func TestS7ExportsKeepSamplesInCanvas(t *testing.T) {
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			src := vocabularySource(t)
			src.Design.Templates = append(src.Design.Templates,
				design.Template{ID: "single", Name: "Post", Nodes: []design.Node{{Type: design.NodePostTitle}, {Type: design.NodeContent}}},
				design.Template{ID: "archive", Name: "Post archive", Nodes: []design.Node{
					{Type: design.NodePostList, Children: []design.Node{{Type: design.NodePostTitle}}},
					{Type: design.NodePagination},
				}},
			)
			out := compile(t, target, src)
			for file, body := range out.files {
				if strings.HasPrefix(file, path.Join(src.Slug, design.PreviewPosts)+"/") {
					t.Errorf("export ships preview route %s", file)
				}
				if strings.Contains(string(body), design.SamplePosts[0].Title) {
					t.Errorf("export ships preview posts in %s", file)
				}
			}
			if target.Info().ID != html.ID {
				return
			}
			for owner, field := range map[string]string{
				"template:single/0": "post-title", "template:archive/0": "post-list",
				"template:archive/0/0": "post-title", "template:archive/1": "pagination",
			} {
				if !reported(target, src, owner, field) {
					t.Errorf("static compatibility omitted %s at %s", field, owner)
				}
			}
		})
	}
}

func TestS7MegaMenuIsCompiledOrReported(t *testing.T) {
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			src := vocabularySource(t)
			src.Design.Menus[0].Items[0].Items = []design.MenuItem{
				{Label: "Vocabulary first column", Page: "home", Items: []design.MenuItem{
					{Label: "Vocabulary third-level link", Page: "home"},
				}},
				{Label: "Vocabulary second column", Page: "home"},
			}
			n := design.Node{Type: design.NodeMenu, Props: map[string]string{"menu": "vocabulary-menu", "submenu": "mega"}}
			owner := placeVocabulary(src.Design, n)
			out := compile(t, target, src)
			if reportedNode(target, src, owner, "submenu") {
				return
			}
			page := compiledPage(t, target, out, src.Slug)
			if isDrupal(out, src.Slug) {
				// The theme writes the menu's links from Drupal's menu.
				items := drupalContentOf(t, out, src.Slug).Menus[0].Items[0].Items
				if len(items) != 2 || items[1].Label != "Vocabulary second column" || len(items[0].Items) != 1 || items[0].Items[0].Label != "Vocabulary third-level link" ||
					!strings.Contains(out.markup, "[studiora-menu|coverage-vocabulary-menu|mega]") || !strings.Contains(page, "studiora-mega-menu") || !hasRule(out.css, "studiora-mega-menu", "display: grid") {
					t.Error("Drupal did not get the menu's columns")
				}
				return
			}
			if !strings.Contains(page, "studiora-mega-menu") || !strings.Contains(page, "Vocabulary second column") ||
				!strings.Contains(page, "Vocabulary third-level link") || !hasRule(out.css, "studiora-mega-menu", "display: grid") {
				t.Errorf("%s neither compiled a column-based mega menu at %s nor reported submenu", target.Info().ID, owner)
			}
		})
	}
}
