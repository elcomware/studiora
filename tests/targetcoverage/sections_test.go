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
