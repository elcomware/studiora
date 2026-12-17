package html

import (
	"bytes"
	"reflect"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func visitorListForExport() design.Node {
	return design.Node{Type: design.NodeList, Props: map[string]string{
		"anchor": "guides", "visitorSearch": "true", "visitorCategories": "true", "visitorInitials": "true", "visitorBatch": "2",
		"ordered": "true", "start": "9", "reversed": "true",
	}, Children: []design.Node{
		{Type: design.NodeListItem, Props: map[string]string{"text": "École & formation", "rich": `<a href="#guide">École &amp; formation</a>`,
			"visitorCategoryKey": "guides", "visitorCategoryLabel": `Docs & "Guides"`},
			Children: []design.Node{{Type: design.NodeList, Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "Nested link stays"}}}}}},
		{Type: design.NodeListItem, Props: map[string]string{"text": "ألبومات المكتبة", "visitorCategoryKey": "events", "visitorCategoryLabel": "فعاليات"}},
		{Type: design.NodeListItem, Props: map[string]string{"text": "Reference"}},
	}}
}

func TestVisitorListPageAndPreviewStayNative(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, visitorListForExport())
	ready := d.ForWrite()
	bundle := compile(t, ports.Source{Design: &ready})
	root := string(bundle.Files["site/index.html"])
	if start := strings.Index(root, `<ol class="list" reversed start="9" id="guides"`); start < 0 {
		t.Fatal("native list numbering or anchor lost")
	}
	for _, want := range []string{
		`data-studiora-visitor-list`, `data-list-search="true"`, `data-list-categories="true"`, `data-list-initials="true"`, `data-list-batch="2"`,
		`data-list-title="École &amp; formation"`, `data-list-category="guides"`, `data-list-category-label="Docs &amp; &#34;Guides&#34;"`,
		`<a href="#guide">École &amp; formation</a>`, `ألبومات المكتبة`, "Nested link stays",
		`<script src="studiora-visitor-list.js" defer></script>`, `<link rel="stylesheet" href="studiora-visitor-list.css">`,
	} {
		if !strings.Contains(root, want) {
			t.Errorf("missing %q", want)
		}
	}
	if strings.Contains(root, `<li hidden`) || strings.Contains(root, `aria-hidden="true">ألبومات`) {
		t.Fatal("scriptless page must show all authored items")
	}
	for _, file := range []string{"site/studiora-visitor-list.js", "site/studiora-visitor-list.css"} {
		if len(bundle.Files[file]) == 0 {
			t.Errorf("expected local asset %s", file)
		}
	}
	if n := string(bundle.Files["site/about/index.html"]); n == "" || strings.Contains(n, "studiora-visitor-list") {
		t.Fatal("the unaffected About page did not remain ordinary")
	}
	preview := compile(t, ports.Source{Design: &ready, Preview: true})
	p := string(preview.Files["site/index.html"])
	if strings.Contains(p, "data-studiora-visitor-list") || strings.Contains(p, "studiora-visitor-list.js") || len(preview.Files["site/studiora-visitor-list.js"]) > 0 ||
		!strings.Contains(p, "Nested link stays") || !strings.Contains(p, `<ol class="list" reversed start="9" id="guides"`) {
		t.Fatal("editor preview activated visitor tools or lost its native contents")
	}
}

func TestOrdinaryAndDormantVisitorListRenderTheSame(t *testing.T) {
	d := loadStarter(t, "simple")
	list := visitorListForExport()
	list.Props = map[string]string{"anchor": "guides", "ordered": "true", "start": "9", "reversed": "true"}
	for i := range list.Children {
		delete(list.Children[i].Props, "visitorCategoryKey")
		delete(list.Children[i].Props, "visitorCategoryLabel")
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, list)
	ordinary := compile(t, ports.Source{Design: d})
	list.Children[0].Props["visitorCategoryKey"] = "guides"
	list.Children[0].Props["visitorCategoryLabel"] = "Guides"
	dormant := d.ForWrite()
	without := compile(t, ports.Source{Design: &dormant})
	if !reflect.DeepEqual(ordinary.Files, without.Files) {
		for name, b := range without.Files {
			if !bytes.Equal(b, ordinary.Files[name]) {
				t.Errorf("dormant metadata altered %s", name)
			}
		}
		t.Fatal("dormant category metadata altered ordinary export")
	}
}

func TestVisitorListCompatibilityNamesComposedAnchorFallback(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, visitorListForExport())
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeHeading, Props: map[string]string{"anchor": "guides", "text": "Header alias", "level": "2"}})
	ready := d.ForWrite()
	if err := ready.Validate(); err != nil {
		t.Fatalf("independent document scopes must remain valid: %v", err)
	}
	issues := (Target{}).Compatibility(ports.Source{Design: &ready})
	for _, issue := range issues {
		if issue.Code == "visitor-list-ambiguous-anchor" && issue.Disposition == "fallback" && strings.Contains(issue.Message, "guides") {
			return
		}
	}
	t.Fatalf("missing native-list fallback for composed alias: %#v", issues)
}
