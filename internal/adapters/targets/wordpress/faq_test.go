package wordpress

import (
	"regexp"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestFAQThemeShipsScopedRenderingWithoutChangingNativeDetails(t *testing.T) {
	d := loadStarter(t, "simple")
	details := design.Node{Type: design.NodeDetails, Props: map[string]string{"summary": "Is this native?", "open": "true"},
		Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "It remains editable."}}}}
	for _, mode := range []string{"single", "multiple"} {
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeGroup,
			Props:    map[string]string{"tag": "section", "sectionCategory": "faq", "sectionFrame": "stack", "faqMode": mode},
			Children: []design.Node{{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{details}}}})
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, details)
	bundles, err := (Target{}).Compile(ports.Source{Kind: project.KindSite, Name: "FAQ Theme", Slug: "faq-theme", Design: d})
	if err != nil || len(bundles) != 2 {
		t.Fatalf("compilation failed: %v, bundles %d", err, len(bundles))
	}
	b := bundles[0]
	functions, hook := string(b.Files[b.Root+"/functions.php"]), string(b.Files[b.Root+"/studiora-faq.php"])
	wxr := string(bundles[1].Files[bundles[1].Root+"/content.xml"])
	if !strings.Contains(functions, "studiora-faq.php") || !strings.Contains(hook, "render_block_data") || !strings.Contains(hook, "render_block_core/details") {
		t.Fatal("FAQ exports need a scoped native Details render hook")
	}
	if !strings.Contains(wxr, "studiora-faq-single") || !strings.Contains(wxr, "studiora-faq-multiple") || strings.Count(wxr, `<!-- wp:details {"showContent":true} -->`) != 3 {
		t.Fatal("FAQ modes must be serialized on native Groups while keeping editable core Details")
	}
	if regexp.MustCompile(`<details[^>]*\sname=`).MatchString(wxr) || strings.Contains(wxr, "application/ld+json") {
		t.Fatal("stored native content must have neither runtime disclosure names nor stored structured data")
	}
	baseline := compileStarterTheme(t, loadStarter(t, "simple"))
	if _, loaded := baseline.Files[baseline.Root+"/studiora-faq.php"]; loaded {
		t.Fatal("unrelated themes should not load the FAQ hook")
	}
}
