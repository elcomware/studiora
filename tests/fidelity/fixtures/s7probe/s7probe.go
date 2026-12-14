// Package s7probe describes the post templates and browser checks shared by
// the Canvas and WordPress sides of the Blank fidelity test.
package s7probe

import (
	_ "embed"

	"studiora/internal/domain/design"
)

//go:embed oracle.cjs
var Browser []byte

const ArchiveName = "blank-fidelity-s7-archive"
const SingleName = "blank-fidelity-s7-single"

type Post struct {
	design.SamplePost
	WordPress string `json:"wordpress"`
}

type Probe struct {
	Kind          string `json:"kind"`
	CanvasHome    string `json:"canvasHome"`
	CanvasArchive string `json:"canvasArchive"`
	WordPressHome string `json:"wordpressHome"`
	Posts         []Post `json:"posts"`
}

// Add saves only authored template choices. The sample content is provided
// by Canvas rendering and by Seed on the real WordPress runtime.
func Add(doc *design.Document) {
	part := func(id string) design.Node {
		return design.Node{Type: design.NodePart, Props: map[string]string{"ref": id}}
	}
	breadcrumbs := func() design.Node {
		return design.Node{Type: design.NodeBreadcrumbs, Props: map[string]string{"home": "Fidelity start", "separator": "/"}}
	}
	main := func(children ...design.Node) design.Node {
		return design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "main"}, Children: children}
	}
	doc.Templates = append(doc.Templates,
		design.Template{ID: "single", Name: "Fidelity single post", Nodes: []design.Node{
			part("header"),
			main(breadcrumbs(),
				design.Node{Type: design.NodePostTitle, Props: map[string]string{"level": "1"}},
				design.Node{Type: design.NodePostDate},
				design.Node{Type: design.NodePostAuthor},
				design.Node{Type: design.NodePostCategories},
				design.Node{Type: design.NodePostImage, Props: map[string]string{"ratio": "16:9"}},
				design.Node{Type: design.NodeContent},
			),
			part("footer"),
		}},
		design.Template{ID: "archive", Name: "Fidelity post archive", Nodes: []design.Node{
			part("header"),
			main(breadcrumbs(),
				design.Node{Type: design.NodePostList, Props: map[string]string{"layout": "grid", "columns": "3", "source": "current"},
					Children: []design.Node{
						{Type: design.NodePostTitle, Props: map[string]string{"level": "2", "link": "true"}},
						{Type: design.NodePostExcerpt, Props: map[string]string{"words": "30"}},
						{Type: design.NodePostReadMore, Props: map[string]string{"text": "Read the fixture post"}},
					}},
			),
			part("footer"),
		}},
	)
	if doc.Tokens.Elements == nil {
		doc.Tokens.Elements = make(map[string]map[string]string)
	}
	doc.Tokens.Elements["post-title"] = map[string]string{"fontWeight": "600"}
	doc.Tokens.Elements["breadcrumbs"] = map[string]string{"letterSpacing": "0.4px"}
}
