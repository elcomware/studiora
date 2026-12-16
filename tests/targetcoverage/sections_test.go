package targetcoverage

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestEveryRegisteredTargetCompilesOrReportsReadyMadeSection(t *testing.T) {
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			src := source(t)
			src.Live = false
			page := &src.Design.Pages[0]
			page.Nodes = append(page.Nodes, design.Node{Type: design.NodeGroup, Props: map[string]string{
				"tag": "section", "sectionCategory": "faq", "sectionFrame": "left",
			}, Children: []design.Node{
				{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "lead"}, Children: []design.Node{
					{Type: design.NodeHeading, Props: map[string]string{"text": "A section authored in Studio"}},
				}},
				{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{
					{Type: design.NodeDetails, Props: map[string]string{"summary": "An editable question"}, Children: []design.Node{
						{Type: design.NodeParagraph, Props: map[string]string{"text": "An editable answer."}},
					}},
				}},
				{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "action"}},
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Extra content added after insertion"}},
			}})
			out := compile(t, target, src)
			if reported(target, src, "page:"+page.ID, "") {
				if strings.Contains(out.markup, "A section authored in Studio") {
					t.Fatal("a target cannot both omit a page and claim to render its authored section")
				}
				return
			}
			for _, want := range []string{"section-frame-left", "section-slot-lead", "section-slot-body", "A section authored in Studio", "An editable question", "An editable answer.", "Extra content added after insertion"} {
				if !strings.Contains(out.markup, want) {
					t.Errorf("missing %q in compiled editable section", want)
				}
			}
			if !strings.Contains(out.css, ".section-frame-left") || !strings.Contains(out.css, "@container") {
				t.Fatal("hosted CSS lacks the adaptive section layout")
			}
		})
	}
}

func TestEveryRegisteredTargetHandlesHeroFormAndSlider(t *testing.T) {
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			src := source(t)
			src.Live = false
			page := &src.Design.Pages[0]
			group := func(body design.Node) design.Node {
				return design.Node{Type: design.NodeGroup, Props: map[string]string{
					"tag": "section", "sectionCategory": "hero", "sectionFrame": "left",
				}, Children: []design.Node{
					{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "lead"}, Children: []design.Node{
						{Type: design.NodeHeading, Props: map[string]string{"text": "Authored hero section"}},
					}},
					{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{body}},
				}}
			}
			slide := func(title string) design.Node {
				return design.Node{Type: design.NodeSlide, Children: []design.Node{
					{Type: design.NodeHeading, Props: map[string]string{"text": title}},
				}}
			}
			formAt := designPath(page, len(page.Nodes)) + "/1/0"
			page.Nodes = append(page.Nodes,
				group(design.Node{Type: design.NodeContactForm, Props: map[string]string{"nameLabel": "Hero enquiry name"}}),
				group(design.Node{Type: design.NodeSlideshow, Props: map[string]string{"transition": "fade"},
					Children: []design.Node{slide("Authored opening slide"), slide("Authored following slide")}}),
			)
			out := compile(t, target, src)
			if target.Info().ID == "drupal" {
				if !reported(target, src, "page:"+page.ID, "") || strings.Contains(out.markup, "Authored hero section") {
					t.Fatal("Drupal must report rather than drop or claim installed hero content")
				}
				return
			}
			for _, want := range []string{"section-category-hero", "Authored hero section", "Authored opening slide", "Authored following slide", "has-fade", "studiora-slideshow.js"} {
				if !strings.Contains(out.markup, want) {
					t.Errorf("missing %q in published hero", want)
				}
			}
			switch target.Info().ID {
			case "html":
				if !reported(target, src, formAt, "") || !strings.Contains(out.markup, "This form cannot send messages on this site.") {
					t.Fatal("static HTML must report the no-delivery contact fallback")
				}
			case "wordpress", "woocommerce":
				if !strings.Contains(out.markup, "Hero enquiry name") || !strings.Contains(out.markup, "data-studiora-contact") {
					t.Fatal("the native content must retain the authored contact node")
				}
			}
		})
	}
}

func TestEveryRegisteredTargetDeclaresAndHandlesGallery(t *testing.T) {
	for _, target := range registeredTargets(t) {
		info := target.Info()
		t.Run(info.ID, func(t *testing.T) {
			src := source(t)
			src.Live = false
			page := &src.Design.Pages[0]
			i := len(page.Nodes)
			page.Nodes = append(page.Nodes, design.Node{Type: design.NodeGroup, Props: map[string]string{
				"tag": "section", "sectionCategory": "gallery", "sectionFrame": "stack", "galleryLayout": "filmstrip",
			}, Children: []design.Node{{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{
				{Type: design.NodeImage, Props: map[string]string{"src": "assets/preview.png", "alt": "Selected gallery photo", "caption": "Authored gallery caption", "galleryCrop": "square"}},
			}}}})
			wantSupport := map[string]string{"html": "native", "wordpress": "emulated", "woocommerce": "emulated", "drupal": "none"}
			var support, note string
			for _, cap := range info.Capabilities {
				if cap.Feature == "section.gallery" {
					support, note = string(cap.Support), cap.Note
				}
			}
			if support == "" || support != wantSupport[info.ID] {
				t.Fatalf("Gallery capability %q; want %q", support, wantSupport[info.ID])
			}
			out := compile(t, target, src)
			onOutput := strings.Contains(out.markup, "Authored gallery caption")
			viewer := strings.Contains(out.markup, "studiora-gallery.js")
			var report string
			for _, issue := range compatibility(target, src) {
				if issue.Path == designPath(page, i) && issue.Message == note {
					report = issue.Disposition
				}
			}
			switch support {
			case "native":
				if !onOutput || !viewer || report != "" {
					t.Fatal("native Gallery must emit the layout, captions and viewer")
				}
			case "emulated":
				if !onOutput || viewer || report != "fallback" || !strings.Contains(out.markup, "wp:image") {
					t.Fatal("emulated Gallery must preserve editable photos and report the same fallback note")
				}
			case "none":
				if onOutput || viewer || report != "omitted" {
					t.Fatal("omitted Gallery must report the same omission note without emitting content")
				}
			}
		})
	}
}

func TestEveryRegisteredTargetHandlesDividerRecipes(t *testing.T) {
	for _, target := range registeredTargets(t) {
		info := target.Info()
		t.Run(info.ID, func(t *testing.T) {
			src := source(t)
			src.Live = false
			p := &src.Design.Pages[0]
			at := designPath(p, len(p.Nodes))
			p.Nodes = append(p.Nodes,
				design.Node{Type: design.NodeSeparator, Props: map[string]string{"dividerKind": "text", "dividerText": "Authored divider center"}},
				design.Node{Type: design.NodeSeparator, Props: map[string]string{"dividerKind": "line", "dividerStyle": "double", "anchor": "portable-divider"}},
			)
			var support, note string
			for _, cap := range info.Capabilities {
				if cap.Feature == "element.dividerGallery" {
					support, note = string(cap.Support), cap.Note
				}
			}
			output := compile(t, target, src)
			var disposition string
			for _, issue := range compatibility(target, src) {
				if issue.Path == at && issue.Message == note {
					disposition = issue.Disposition
				}
			}
			textRetained := strings.Contains(output.markup, "Authored divider center")
			switch info.ID {
			case "html":
				if support != "native" || !textRetained || !strings.Contains(output.markup, `data-divider-style="double"`) || disposition != "" {
					t.Fatal("Static must render the authored divider without a fallback")
				}
			case "wordpress", "woocommerce":
				if support != "emulated" || !textRetained || !strings.Contains(output.markup, "wp:separator") ||
					!strings.Contains(output.markup, "divider-style-double") || disposition != "fallback" {
					t.Fatal("destination must preserve the rule, separately editable center content and fallback note")
				}
			case "drupal":
				if support != "none" || textRetained || disposition != "omitted" {
					t.Fatal("theme-only target must name the content omission")
				}
			}
		})
	}
}

func TestEveryRegisteredTargetHandlesPortableGrid(t *testing.T) {
	for _, target := range registeredTargets(t) {
		info := target.Info()
		t.Run(info.ID, func(t *testing.T) {
			src := source(t)
			src.Live = false
			page := &src.Design.Pages[0]
			at := designPath(page, len(page.Nodes))
			cells := []design.Node{}
			for _, body := range []string{"First grid cell body", "Second grid cell body"} {
				cells = append(cells, design.Node{Type: design.NodeGroup, Props: map[string]string{"gridCell": "true"},
					Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": body}}}})
			}
			page.Nodes = append(page.Nodes, design.Node{Type: design.NodeGroup,
				Props: map[string]string{"layout": "grid", "gridColumns": "2", "gridRows": "1"}, Children: cells})
			var support, note string
			for _, cap := range info.Capabilities {
				if cap.Feature == "container.grid" {
					support, note = string(cap.Support), cap.Note
				}
			}
			output := compile(t, target, src)
			var disposition string
			for _, issue := range compatibility(target, src) {
				if issue.Path == at && issue.Message == note {
					disposition = issue.Disposition
				}
			}
			a := strings.Index(output.markup, "First grid cell body")
			b := strings.Index(output.markup, "Second grid cell body")
			switch info.ID {
			case "html":
				if support != "native" || a < 0 || b <= a || !strings.Contains(output.markup, "data-studiora-grid") ||
					!strings.Contains(output.markup, "--studiora-grid-columns:2") || !strings.Contains(output.css, "grid-template-columns: repeat(var(--studiora-grid-columns)") || disposition != "" {
					t.Fatal("static must retain the CSS tracks and authored order")
				}
			case "wordpress", "woocommerce":
				if support != "emulated" || a < 0 || b <= a || !strings.Contains(output.markup, "wp:group") ||
					!strings.Contains(output.markup, `"orientation":"vertical"`) || strings.Contains(output.markup, "data-studiora-grid") || disposition != "fallback" {
					t.Fatal("native editable Groups must retain the reading order and report the fallback")
				}
			case "drupal":
				if support != "none" || a >= 0 || b >= 0 || disposition != "omitted" {
					t.Fatal("theme-only destination must report the grid omission")
				}
			}
		})
	}
}
