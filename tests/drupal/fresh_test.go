//go:build fresh_drupal

package drupal_test

import (
	"encoding/json"
	"io"
	"io/fs"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"studiora/internal/adapters/targets/drupal"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

type fixture struct {
	*testing.T
	root, url string
}

// stock is a Drupal that was installed with its Standard profile and nothing
// else.
func stock(t *testing.T) fixture {
	t.Helper()
	f := fixture{t, os.Getenv("STUDIORA_DRUPAL_ROOT"), os.Getenv("STUDIORA_DRUPAL_URL")}
	if f.root == "" || f.url == "" {
		t.Fatal("use a disposable Drupal fixture and supply STUDIORA_DRUPAL_ROOT and STUDIORA_DRUPAL_URL")
	}
	if !strings.HasPrefix(f.url, "http://127.0.0.1:") {
		t.Fatal("fresh test must use a local loopback Drupal instance")
	}
	version := f.run("echo \\Drupal::VERSION;")
	if !regexp.MustCompile(`^(11\.[45]|12\.0)\.`).MatchString(version) {
		t.Fatalf("fixture must run a supported Drupal, got %q", version)
	}
	t.Logf("Drupal %s", version)
	return f
}

// run runs PHP code inside the installed site.
func (f fixture) run(code string) string {
	f.Helper()
	const boot = `$autoloader = require 'autoload.php';
$request = \Symfony\Component\HttpFoundation\Request::create(getenv('STUDIORA_DRUPAL_URL') . '/');
$kernel = \Drupal\Core\DrupalKernel::createFromRequest($request, $autoloader, 'prod');
$kernel->boot();
$kernel->preHandle($request);
`
	cmd := exec.Command("php", "-d", "memory_limit=512M", "-r", boot+code)
	cmd.Dir = filepath.Join(f.root, "web")
	b, err := cmd.CombinedOutput()
	if err != nil {
		f.Fatalf("Drupal could not run\n%s\n%v\n%s", code, err, b)
	}
	return strings.TrimSpace(string(b))
}

func (f fixture) get(address string) string {
	f.Helper()
	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Get(f.url + address)
	if err != nil {
		f.Fatal(err)
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(resp.Body)
	if err != nil || resp.StatusCode != http.StatusOK {
		f.Fatalf("GET %s: status=%d, %v", address, resp.StatusCode, err)
	}
	return string(raw)
}

func (f fixture) has(address string, wanted ...string) {
	f.Helper()
	page := f.get(address)
	for _, words := range wanted {
		if !strings.Contains(page, words) {
			f.Errorf("%s lacks %q", address, words)
		}
	}
	if left := regexp.MustCompile(`\[studiora-[a-z]+[|\]]|@studiora@|STUDIORA_`).FindString(page); left != "" {
		f.Errorf("%s shows the unfilled place %q", address, left)
	}
}

// unpack writes an export into the folders where people put it.
func (f fixture) unpack(src ports.Source) (theme string) {
	f.Helper()
	bundles, err := drupal.Target{}.Compile(src)
	if err != nil {
		f.Fatal(err)
	}
	for i, b := range bundles {
		folder := []string{"themes", "modules"}[i]
		for name, raw := range b.Files {
			dst := filepath.Join(f.root, "web", folder, "custom", filepath.FromSlash(name))
			if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
				f.Fatal(err)
			}
			if err := os.WriteFile(dst, raw, 0o644); err != nil {
				f.Fatal(err)
			}
		}
	}
	return bundles[0].Root
}

func starter(t *testing.T, id string) ports.Source {
	t.Helper()
	raw, err := starters.Designs.ReadFile("designs/" + id + ".json")
	if err != nil {
		t.Fatal(err)
	}
	src := ports.Source{Kind: project.KindSite, Design: &design.Document{}, Assets: map[string][]byte{}, Year: 2026}
	if err := json.Unmarshal(raw, src.Design); err != nil {
		t.Fatal(err)
	}
	root := path.Join("designs", id, "assets")
	if _, err := fs.Stat(starters.Designs, root); err != nil {
		return src // a design without pictures
	}
	err = fs.WalkDir(starters.Designs, root, func(name string, e fs.DirEntry, err error) error {
		if err != nil || e.IsDir() {
			return err
		}
		src.Assets[strings.TrimPrefix(name, root+"/")], err = starters.Designs.ReadFile(name)
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	return src
}

func words(s string) design.Node {
	return design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": s}}
}

// The two tests share one Drupal and run in this order.
func TestWebsiteOnInstalledDrupal(t *testing.T) {
	f := stock(t)
	src := starter(t, "business")
	src.Slug = "drupal-proof"
	d := src.Design
	d.Site.Locales = append(d.Site.Locales, design.ContentLocale{Tag: "fr", Label: "Français"})
	d.Pages = append(d.Pages,
		design.Page{ID: "accueil", Slug: "accueil", Title: "Bienvenue chez nous", Status: design.PagePublished, TranslationOf: "home", Language: "fr", Nodes: []design.Node{words("Écrit en français")}},
		design.Page{ID: "proof", Slug: "proof", Title: "Proof page", Status: design.PagePublished, Nodes: []design.Node{
			{Type: design.NodeContactForm, Props: map[string]string{"submitLabel": "Send the proof"}},
			{Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "24", "listColumns": "2"}, Children: []design.Node{
				{Type: design.NodeListItem, Props: map[string]string{"text": "Twenty-fourth"}},
			}},
			words("Braces {{ stay }} {% as %} they are"),
		}},
		design.Page{ID: "draft", Slug: "draft", Title: "Unfinished page", Status: design.PageDraft, Nodes: []design.Node{words("Nobody may read this")}},
	)
	theme := f.unpack(src)
	module := theme + "_content"
	f.run(`\Drupal::service('module_installer')->install(['` + module + `']);`)

	for _, p := range d.Pages {
		if p.Status != design.PagePublished {
			continue
		}
		f.has("/"+strings.TrimSuffix(d.PageRoute(p), "/"), `<div class="studiora-page`, "/themes/custom/"+theme+"/", "Harlow &amp; Reed")
	}
	f.has("/", `hreflang="fr"`, "/sites/default/files/"+theme+"/assets/", "Projects</a>")
	f.has("/projects", `<a href="/projects" aria-current="page">`)
	f.has("/fr", "Écrit en français", `<html lang="fr"`)
	if f.run(`echo \Drupal::service('extension.list.module')->exists('contact') ? 'yes' : 'no';`) == "yes" {
		f.has("/proof", `value="Send the proof"`, `name="message[0][value]"`)
	} else {
		f.has("/proof", "This form cannot send messages yet.")
	}
	f.has("/proof", `start="24"`, "Twenty-fourth", "Braces {{ stay }} {% as %} they are")
	if titles := f.run(`foreach (\Drupal\node\Entity\Node::loadMultiple() as $n) echo $n->label(), "\n";`); strings.Contains(titles, "Unfinished page") {
		t.Error("a draft was brought in")
	}

	// Every page and shared part is ordinary Drupal content.
	again := func(replace string) string {
		return f.run(`echo json_encode(\Drupal\` + module + `\Importer::create(\Drupal::getContainer())->import(` + replace + `));`)
	}
	if got := again("FALSE"); got != `{"pages":0,"menus":0,"kept":[]}` {
		t.Errorf("importing the same website again changed it: %s", got)
	}
	f.run(`$n = current(\Drupal::entityTypeManager()->getStorage('node')->loadByProperties(['title' => 'Proof page']));
$n->set('studiora_sections', [['value' => '<p>Written in Drupal</p>', 'format' => 'studiora']])->save();
$l = current(\Drupal::entityTypeManager()->getStorage('menu_link_content')->loadByProperties(['title' => 'Projects', 'menu_name' => 'drupal-proof-main']));
$l->set('title', 'Our work')->save();`)
	if got := again("FALSE"); !strings.Contains(got, `"kept":["Proof page",`) {
		t.Errorf("an import must name what it leaves alone: %s", got)
	}
	f.has("/proof", "Written in Drupal", "Our work</a>")
	again("TRUE")
	f.has("/proof", "Twenty-fourth", "Projects</a>")

	// The website stays when the module goes.
	f.run(`\Drupal::service('module_installer')->uninstall(['` + module + `']);`)
	f.has("/proof", "Twenty-fourth", "Projects</a>")
	if errors := f.run(`foreach (\Drupal::database()->query("SELECT message, variables FROM {watchdog} WHERE severity <= 3 AND type = 'php'") as $e) echo $e->message, $e->variables, "\n";`); errors != "" {
		t.Errorf("Drupal logged errors: %s", errors)
	}
}

func TestThemeAloneOnInstalledDrupal(t *testing.T) {
	f := stock(t)
	src := starter(t, "simple")
	src.Kind, src.Slug = project.KindTheme, "drupal-theme"
	src.Design.Pages[0].Nodes = append(src.Design.Pages[0].Nodes, words("Page words stay in Studiora"))
	theme := f.unpack(src)
	f.run(`\Drupal::service('theme_installer')->install(['` + theme + `']);
\Drupal::configFactory()->getEditable('system.theme')->set('default', '` + theme + `')->save();
\Drupal::configFactory()->getEditable('system.performance')->set('css.preprocess', FALSE)->save();`)
	f.run(`
use Drupal\node\Entity\Node;
use Drupal\node\Entity\NodeType;
use Drupal\menu_link_content\Entity\MenuLinkContent;
if (!NodeType::load('page')) {
  NodeType::create(['type' => 'page', 'name' => 'Basic page'])->save();
}
$n = Node::create(['type' => 'page', 'title' => 'Native Drupal fixture page', 'status' => 1]);
if ($n->hasField('studiora_sections')) {
  $n->set('studiora_sections', ['value' => 'Drupal renders this native page. <ol start="7"><li>Drupal native list item seven</li><li>Drupal native list item eight</li></ol>', 'format' => 'full_html']);
}
$n->save();
\Drupal::configFactory()->getEditable('system.site')->set('page.front', '/node/' . $n->id())->save();
MenuLinkContent::create(['title' => 'Fixture navigation link', 'link' => ['uri' => 'entity:node/' . $n->id()], 'menu_name' => 'main', 'enabled' => TRUE])->save();
`)
	f.run("drupal_flush_all_caches();")
	page := f.get("/")
	if strings.Contains(page, "Page words stay in Studiora") {
		t.Fatal("a theme must not bring page content")
	}
	css := "/themes/custom/" + theme + "/css/styles.css"
	f.has("/", css, "Drupal renders this native page.", "Fixture navigation link")
	nativeList := regexp.MustCompile(`<ol\b[^>]*\bstart="7"[^>]*>\s*<li>\s*Drupal native list item seven\s*</li>\s*<li>\s*Drupal native list item eight\s*</li>\s*</ol>`)
	if !nativeList.MatchString(page) {
		t.Error("the theme must keep Drupal's own numbered list as it is")
	}
	if !strings.Contains(f.get(css), "--color-accent: #3858e9") {
		t.Error("the stylesheet lacks the design's colours")
	}
}
