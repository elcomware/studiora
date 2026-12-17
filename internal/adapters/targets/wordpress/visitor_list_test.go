package wordpress

import (
	"encoding/hex"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestVisitorListNativeMetadataAndConditionalThemeAssets(t *testing.T) {
	d := loadStarter(t, "simple")
	before, err := (Target{}).Compile(ports.Source{Design: d, Slug: "ordinary", Kind: project.KindSite})
	if err != nil {
		t.Fatal(err)
	}
	for path := range before[0].Files {
		if strings.Contains(path, "studiora-visitor-") {
			t.Fatalf("ordinary export gained %s", path)
		}
	}
	list := design.Node{Type: design.NodeList, Props: map[string]string{"anchor": "native-guides", "ordered": "true", "reversed": "true", "start": "9",
		"visitorSearch": "true", "visitorCategories": "true", "visitorInitials": "true", "visitorBatch": "2"},
		Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "أُسُس القراءة", "rich": `<a href="#study">أُسُس القراءة</a>`, "visitorCategoryKey": "library", "visitorCategoryLabel": "المكتبة"},
			Children: []design.Node{{Type: design.NodeList, Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "Nested proof"}}}}}}},
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, list)
	doc := d.ForWrite()
	w := &blockWriter{doc: &doc}
	w.list(list)
	markup := w.b.String()
	for _, want := range []string{`"anchor":"native-guides"`, `"ordered":true`, `"reversed":true`, `"start":9`,
		"studiora-vlist-native studiora-vlist-search studiora-vlist-category studiora-vlist-initial studiora-vlist-batch-2",
		"studiora-vlist-key-library studiora-vlist-label-" + hex.EncodeToString([]byte("المكتبة")), `<a href="#study">أُسُس القراءة</a>`, "Nested proof"} {
		if !strings.Contains(markup, want) {
			t.Errorf("native blocks missing %q: %s", want, markup)
		}
	}
	if strings.Contains(markup, "data-studiora") || strings.Contains(markup, "<!-- wp:html") {
		t.Fatal("the native block stores visitor markup rather than native metadata")
	}
	got, err := (Target{}).Compile(ports.Source{Design: &doc, Slug: "proof", Kind: project.KindSite})
	if err != nil {
		t.Fatal(err)
	}
	files := got[0].Files
	for _, name := range []string{"studiora-visitor-list.js", "studiora-visitor-list.css", "studiora-visitor-native.js", "studiora-visitor-list.php"} {
		if len(files["proof/"+name]) == 0 {
			t.Errorf("missing local theme asset %s", name)
		}
	}
	hook := string(files["proof/studiora-visitor-list.php"])
	if !strings.Contains(hook, "render_block_core/list") || !strings.Contains(hook, "wp_is_json_request") || !strings.Contains(hook, "in_footer") {
		t.Errorf("visitor theme hook not scoped to rendered native blocks: %s", hook)
	}
}
