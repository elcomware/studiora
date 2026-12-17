//go:build fresh_drupal

package drupal_test

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
	"time"

	"studiora/internal/adapters/targets/drupal"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func TestThemeOnInstalledDrupal(t *testing.T) {
	root, url := os.Getenv("STUDIORA_DRUPAL_ROOT"), os.Getenv("STUDIORA_DRUPAL_URL")
	if root == "" || url == "" {
		t.Fatal("use a disposable Drupal fixture and supply STUDIORA_DRUPAL_ROOT and STUDIORA_DRUPAL_URL")
	}
	if !strings.HasPrefix(url, "http://127.0.0.1:") {
		t.Fatal("fresh test must use a local loopback Drupal instance")
	}
	drush := func(args ...string) string {
		t.Helper()
		cmd := exec.Command(filepath.Join(root, "vendor", "bin", "drush"), append([]string{"--uri=" + url}, args...)...)
		cmd.Dir = root
		b, err := cmd.CombinedOutput()
		if err != nil {
			t.Fatalf("Drush %v: %v\n%s", args, err, b)
		}
		return strings.TrimSpace(string(b))
	}
	if version := drush("status", "--field=drupal-version"); version != "11.5.0" {
		t.Fatalf("fixture must run Drupal 11.5.0, got %q", version)
	}

	starter, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var doc design.Document
	if err := json.Unmarshal(starter, &doc); err != nil {
		t.Fatal(err)
	}
	const omittedHero = "This Studio hero is not installed in Drupal"
	const omittedDivider = "fixture-authored-fade"
	const omittedGrid = "fixture-authored-grid-gaps"
	const omittedBalancedList = "fixture-authored-balanced-list"
	const omittedBalancedItem = "Authored Studio balanced list fixture item"
	doc.Pages[0].Nodes = append(doc.Pages[0].Nodes, design.Node{Type: design.NodeGroup, Props: map[string]string{
		"tag": "section", "sectionCategory": "hero", "sectionFrame": "left",
	}, Children: []design.Node{
		{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "lead"}, Children: []design.Node{
			{Type: design.NodeHeading, Props: map[string]string{"text": omittedHero}},
		}},
		{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{
			{Type: design.NodeContactForm, Props: map[string]string{"nameLabel": "Omitted hero request"}},
		}},
	}})
	doc.Pages[0].Nodes = append(doc.Pages[0].Nodes, design.Node{Type: design.NodeSeparator, Props: map[string]string{
		"dividerKind": "line", "dividerStyle": "fade", "borderWidth": "11px", "anchor": omittedDivider,
	}})
	doc.Pages[0].Nodes = append(doc.Pages[0].Nodes, design.Node{Type: design.NodeGroup, Props: map[string]string{
		"layout": "grid", "gridColumns": "1", "gridRows": "1", "rowGap": "32px", "columnGap": "11px", "anchor": omittedGrid,
	}, Children: []design.Node{{Type: design.NodeGroup, Props: map[string]string{"gridCell": "true"}}}})
	// A theme-only export leaves Drupal's native page content in charge.
	// Its report must name the authored list whose layout it cannot install.
	listPath := "page:" + doc.Pages[0].ID + "/" + strconv.Itoa(len(doc.Pages[0].Nodes))
	doc.Pages[0].Nodes = append(doc.Pages[0].Nodes, design.Node{Type: design.NodeList, Props: map[string]string{
		"anchor": omittedBalancedList, "listColumns": "2", "ordered": "true", "start": "24", "reversed": "true",
	}, Children: []design.Node{
		{Type: design.NodeListItem, Props: map[string]string{"text": omittedBalancedItem}},
		{Type: design.NodeListItem, Props: map[string]string{"text": "Another authored Studio item"}},
	}})
	src := ports.Source{Kind: project.KindTheme, Name: "Studiora Drupal proof", Slug: "drupal-proof", Design: &doc}
	target := drupal.Target{}
	omitted, listOmitted := false, false
	for _, issue := range target.Compatibility(src) {
		if issue.Path == "page:"+doc.Pages[0].ID && issue.Disposition == "omitted" && strings.Contains(issue.Message, "does not install page content") {
			omitted = true
		}
		if issue.Path == listPath && issue.Disposition == "omitted" && issue.Code == "list-columns-theme-only" &&
			strings.Contains(issue.Message, "does not install this authored list or its responsive column layout") {
			listOmitted = true
		}
	}
	if !omitted {
		t.Fatal("compatibility must report that theme export does not install the authored hero")
	}
	if !listOmitted {
		t.Fatalf("compatibility must identify the authored balanced list omitted at %s", listPath)
	}
	bs, err := target.Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	rootName := bs[0].Root
	for name, bytes := range bs[0].Files {
		dst := filepath.Join(root, "web", "themes", "custom", filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(dst), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(dst, bytes, 0644); err != nil {
			t.Fatal(err)
		}
	}
	drush("theme:enable", rootName, "-y")
	drush("config:set", "system.theme", "default", rootName, "-y")
	drush("config:set", "system.performance", "css.preprocess", "0", "-y")
	drush("php:eval", `
use Drupal\block\Entity\Block;
use Drupal\node\Entity\Node;
use Drupal\node\Entity\NodeType;
use Drupal\menu_link_content\Entity\MenuLinkContent;
$theme = \Drupal::config('system.theme')->get('default');
foreach (array(
  'content' => 'system_main_block',
  'header' => 'system_branding_block',
  'primary_menu' => 'system_menu_block:main',
) as $region => $plugin) {
  Block::create(array('id'=>'studiora_fixture_'.$region,'status'=>TRUE,'theme'=>$theme,'region'=>$region,
    'plugin'=>$plugin,'settings'=>array('id'=>$plugin,'label_display'=>FALSE,'provider'=>'system')))->save();
}
if (!NodeType::load('page')) {
  throw new \RuntimeException('The Basic page recipe was not applied to the fixture.');
}
Block::create(array('id'=>'studiora_fixture_title','status'=>TRUE,'theme'=>$theme,'region'=>'content',
  'plugin'=>'page_title_block','weight'=>-10,'settings'=>array('id'=>'page_title_block','label_display'=>FALSE,'provider'=>'core')))->save();
$n = Node::create(array('type'=>'page','title'=>'Native Drupal fixture page','status'=>1,
  'body'=>array('value'=>'Drupal renders this native page body through the Studiora theme. <ol start="7"><li>Drupal native list item seven</li><li>Drupal native list item eight</li></ol>','format'=>'basic_html')));
$n->save();
\Drupal::configFactory()->getEditable('system.site')->set('page.front','/node/'.$n->id())->save();
MenuLinkContent::create(array('title'=>'Fixture navigation link','link'=>array('uri'=>'entity:node/'.$n->id()),'menu_name'=>'main','enabled'=>TRUE))->save();
`)
	drush("cache:rebuild")

	client := &http.Client{Timeout: 15 * time.Second}
	get := func(path string) string {
		t.Helper()
		resp, err := client.Get(url + path)
		if err != nil {
			t.Fatal(err)
		}
		defer resp.Body.Close()
		raw, err := io.ReadAll(resp.Body)
		if err != nil || resp.StatusCode != http.StatusOK {
			t.Fatalf("GET %s: status=%d, %v", path, resp.StatusCode, err)
		}
		return string(raw)
	}
	page := get("/")
	if strings.Contains(page, omittedHero) || strings.Contains(page, "Omitted hero request") {
		t.Fatal("theme-only installation unexpectedly imported the authored hero content")
	}
	if strings.Contains(page, omittedDivider) {
		t.Fatal("theme-only installation unexpectedly imported an authored divider")
	}
	if strings.Contains(page, omittedGrid) {
		t.Fatal("theme-only installation unexpectedly imported an authored grid")
	}
	if strings.Contains(page, omittedBalancedList) || strings.Contains(page, omittedBalancedItem) {
		t.Fatal("theme-only installation unexpectedly imported an authored balanced list")
	}
	t.Log("Drupal reported the authored balanced list at its design path and served native content without importing it.")
	nativeList := regexp.MustCompile(`<ol\b[^>]*\bstart="7"[^>]*>\s*<li>\s*Drupal native list item seven\s*</li>\s*<li>\s*Drupal native list item eight\s*</li>\s*</ol>`)
	if !nativeList.MatchString(page) {
		t.Fatal("the theme must preserve the existing Drupal native ordered list, start number and item order")
	}
	t.Log("Drupal preserved the native ordered list and its numbering alongside the reported authored-list omission.")
	for _, marker := range []string{"studiora-drupal", "Native Drupal fixture page", "Fixture navigation link", "Drupal renders this native page body"} {
		if !strings.Contains(page, marker) {
			t.Errorf("rendered page lacks %q", marker)
		}
	}
	cssPath := "/themes/custom/" + rootName + "/css/styles.css"
	if !strings.Contains(page, cssPath) {
		t.Errorf("native theme did not attach the stylesheet %s", cssPath)
	}
	css := get(cssPath)
	if !strings.Contains(css, "--color-accent: #3858e9") {
		t.Error("attached stylesheet did not carry the design palette")
	}
	if !strings.Contains(css, "border-block-start-color: transparent; background: linear-gradient") ||
		!strings.Contains(css, "border-block-start-color: CanvasText; background: none") {
		t.Error("attached theme stylesheet did not carry the shared fade rule and forced-colors fallback")
	}
	t.Log("Drupal served the shared fading-divider stylesheet without installing the authored divider.")
	if !strings.Contains(css, "column-gap: 11px; row-gap: 32px") {
		t.Error("attached theme stylesheet did not carry the authored grid gap values")
	}
	t.Log("Drupal served the shared grid gap stylesheet without installing the authored grid.")
	t.Logf("Drupal 11.5.0 activated %s and served native content, site navigation and the design stylesheet", rootName)
}
