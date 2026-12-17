package targetcoverage

import (
	"strings"
	"studiora/internal/domain/design"
	"testing"
)

func TestDescriptionListKeepsOrderedTermsAndLinkedDefinitions(t *testing.T) {
	for _, target := range registeredTargets(t) {
		id := target.Info().ID
		t.Run(id, func(t *testing.T) {
			src := source(t)
			term := func(k, plain, rich string) design.Node {
				return design.Node{Type: design.NodeDescriptionItem, Props: map[string]string{"text": k},
					Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": plain, "rich": rich}}}}
			}
			src.Design.Pages[0].Nodes = []design.Node{{Type: design.NodeDescriptionList, Props: map[string]string{"descriptionLayout": "table", "anchor": "paired-terms"}, Children: []design.Node{
				term("Warranty period", "See full terms", `See <a href="#paired-terms">full terms</a>`), term("Support", "First response", ""),
			}}}
			d := src.Design.ForWrite()
			src.Design = &d
			got := compile(t, target, src)
			if id == "drupal" {
				found := false
				for _, i := range target.Compatibility(src) {
					found = found || i.Code == "description-list-theme-only"
				}
				if !found {
					t.Error("must report the theme-only omission")
				}
				return
			}
			page := compiledPage(t, target, got, src.Slug)
			last := -1
			for _, frag := range []string{"Warranty period", "full terms", "Support", "First response"} {
				i := strings.Index(page, frag)
				if i <= last {
					t.Errorf("term pair lost order or is missing: %q", frag)
				}
				last = i
			}
			if id == "html" {
				for _, frag := range []string{`<dl`, `<dt>Warranty period</dt>`, `<dd>`, `data-description-layout="table"`, `href="#paired-terms"`} {
					if !strings.Contains(page, frag) {
						t.Errorf("missing %q", frag)
					}
				}
			}
			if isWordPressGridTarget(id) {
				if strings.Contains(page, "<dl") || !strings.Contains(page, `<p><strong>Warranty period</strong></p>`) || !strings.Contains(page, `"className":"studiora-definition-row"`) {
					t.Error("expected editable core Groups and paragraphs")
				}
				found := false
				for _, i := range target.Compatibility(src) {
					found = found || i.Code == "description-list-groups"
				}
				if !found {
					t.Error("missing explicit native fallback")
				}
			}
		})
	}
}
