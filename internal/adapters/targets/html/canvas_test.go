package html

import (
	"fmt"
	"strconv"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func canvasFixture(t testing.TB, pages int) ports.Source {
	t.Helper()
	src := ports.Source{
		Kind: project.KindSite, Name: "Canvas fixture", Slug: "canvas-fixture",
		Preview: true, Year: 2026,
		Design: &design.Document{},
	}
	doc := *loadStarter(t, "blank")
	p := doc.Pages[0]
	for i := range pages - 1 {
		n := p
		n.ID = "page-" + strconv.Itoa(i+2)
		n.Title, n.Slug, n.Home = n.ID, n.ID, false
		doc.Pages = append(doc.Pages, n)
	}
	src.Design = &doc
	if err := doc.Validate(); err != nil {
		t.Fatal(err)
	}
	return src
}

func TestCanvasOnlyReturnsTheActivePageAndStyles(t *testing.T) {
	src := canvasFixture(t, 12)
	p := &src.Design.Pages[1]
	p.Nodes = append(p.Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "The active draft"}})
	p.Status = design.PageDraft
	frame, err := (Target{}).RenderCanvas(src, p.ID, "")
	if err != nil {
		t.Fatal(err)
	}
	b, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	published := string(b[0].Files[src.Slug+"/"+p.Slug+"/index.html"])
	if !strings.Contains(frame.Body, "The active draft") || !strings.Contains(published, "The active draft") ||
		!strings.Contains(frame.Body, "data-studiora") || !strings.Contains(frame.CSS, "--content-width:") {
		t.Fatal("the canvas lost canonical output, styles or editing paths")
	}
}

func BenchmarkCanvasRendering(b *testing.B) {
	for _, pages := range []int{1, 100} {
		src := canvasFixture(b, pages)
		for _, activeOnly := range []bool{true, false} {
			label := "whole-site"
			if activeOnly {
				label = "active-view"
			}
			b.Run(fmt.Sprintf("%d-pages/%s", pages, label), func(b *testing.B) {
				b.ReportAllocs()
				for b.Loop() {
					if activeOnly {
						if _, err := (Target{}).RenderCanvas(src, src.Design.Pages[0].ID, ""); err != nil {
							b.Fatal(err)
						}
					} else if _, err := (Target{}).Compile(src); err != nil {
						b.Fatal(err)
					}
				}
			})
		}
	}
}
