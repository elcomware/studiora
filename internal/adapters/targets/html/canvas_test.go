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

func TestImageCaptionIsSelectableAndExportsAsFigure(t *testing.T) {
	src := canvasFixture(t, 1)
	p := &src.Design.Pages[0]
	p.Nodes = append(p.Nodes,
		design.Node{Type: design.NodeImage, Props: map[string]string{
			"src": "https://example.com/harbour.png", "alt": "Two boats", "caption": "The harbour <at sunrise>",
			"width": "240px", "anchor": "harbour", "alignSelf": "end", "hidden@mobile": "true",
		}},
		design.Node{Type: design.NodeImage, Props: map[string]string{
			"src": "https://example.com/old.png", "alt": "The old pier", "caption": " ",
		}},
	)
	frame, err := (Target{}).RenderCanvas(src, p.ID, "")
	if err != nil {
		t.Fatal(err)
	}
	src.Preview = false
	page := string(compile(t, src).Files[src.Slug+"/index.html"])
	for _, markup := range []string{withoutWritable(frame.Body), page} {
		for _, fragment := range []string{
			`id="harbour"`, `alt="Two boats" style="width:240px"`,
			`<figcaption>The harbour &lt;at sunrise&gt;</figcaption></figure>`,
		} {
			if !strings.Contains(markup, fragment) {
				t.Errorf("missing %q in %s", fragment, markup)
			}
		}
		if strings.Count(markup, "<figcaption>") != 1 {
			t.Error("empty or whitespace caption produced a figure")
		}
	}
	if !strings.Contains(frame.Body, `<figure class="studiora-image-figure `+styleClass(p.Nodes[len(p.Nodes)-2])+`" id="harbour" data-studiora="page:`+p.ID) ||
		strings.Contains(page, "data-studiora") {
		t.Error("the figure should own the canvas selection only")
	}
}

func TestCollapsedDisclosureSourceRetainsNativeStructure(t *testing.T) {
	src := canvasFixture(t, 1)
	p := &src.Design.Pages[0]
	p.Nodes = append(p.Nodes, design.Node{Type: "details", Props: map[string]string{"summary": "Delivery <details>"},
		Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Ships in two days"}}}})
	frame, err := (Target{}).RenderCanvas(src, p.ID, "")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(withoutWritable(frame.Body), `<summary>Delivery &lt;details&gt;</summary>`) ||
		!strings.Contains(frame.Body, "Ships in two days") || strings.Contains(frame.Body, " open>") {
		t.Fatal("canvas source lost the native collapsed disclosure or its editable children")
	}
}

func TestSharedFooterWrapperParticipatesInShortPageFlow(t *testing.T) {
	src := canvasFixture(t, 1)
	src.Design = loadStarter(t, "simple")
	frame, err := (Target{}).RenderCanvas(src, src.Design.Pages[0].ID, "")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(frame.Body, `class="part part-footer studiora-footer-region"`) {
		t.Fatal("the shared footer's outer wrapper is not marked for page flow")
	}
	if !strings.Contains(frame.CSS, "body:has(> .page-main ~ :is(footer, .studiora-footer-region))") {
		t.Fatal("the canvas must fill short pages only when main content precedes a site footer")
	}
}

func TestCanvasAndExportShareResponsiveContentGutters(t *testing.T) {
	src := canvasFixture(t, 1)
	src.Preview = true
	frame, err := (Target{}).RenderCanvas(src, src.Design.Pages[0].ID, "")
	if err != nil {
		t.Fatal(err)
	}
	src.Preview = false
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	for _, fragment := range []string{
		"padding-left: var(--studiora-gutter-left)", "--studiora-gutter-right: 1.5rem",
		":not(.studiora-width-full, .studiora-width-wide", "p, .studiora-contact",
	} {
		if !strings.Contains(frame.CSS, fragment) || !strings.Contains(string(bundles[0].Files[src.Slug+"/studiora.css"]), fragment) {
			t.Errorf("missing shared responsive gutter fragment: %s", fragment)
		}
	}
}

func TestOptionalStripsStayOutsideMainInCanvasAndStaticHTML(t *testing.T) {
	src := canvasFixture(t, 1)
	src.Design = loadStarter(t, "simple")
	for _, area := range []design.PartArea{design.AreaBeforeHeader, design.AreaAfterFooter} {
		src.Design.Parts = append(src.Design.Parts, design.Part{
			ID: string(area), Area: area, Name: string(area),
			Nodes: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Inside " + string(area)}}},
		})
	}
	for i := range src.Design.Templates {
		tpl := &src.Design.Templates[i]
		tpl.Nodes = append([]design.Node{{Type: design.NodePart, Props: map[string]string{"ref": "before-header"}}}, tpl.Nodes...)
		tpl.Nodes = append(tpl.Nodes, design.Node{Type: design.NodePart, Props: map[string]string{"ref": "after-footer"}})
	}
	id := src.Design.Pages[0].ID
	frame, err := (Target{}).RenderCanvas(src, id, "")
	if err != nil {
		t.Fatal(err)
	}
	src.Preview = false
	out, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	for name, content := range map[string]string{
		"canvas": frame.Body, "static": string(out[0].Files[src.Slug+"/index.html"]),
	} {
		last := -1
		for _, value := range []string{
			"studiora-before-header", "Inside before-header", "<header", "<main", "</main>",
			"studiora-footer-region", "studiora-after-footer", "Inside after-footer",
		} {
			i := strings.Index(content, value)
			if i <= last {
				t.Fatalf("%s: %q missing or not in order:\n%s", name, value, content)
			}
			last = i
		}
	}
}
