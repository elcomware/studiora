package targetcoverage

import (
	"encoding/json"
	"html"
	"path"
	"regexp"
	"strings"
	"testing"
)

// drupalSite is what the content module brings into Drupal.
type drupalSite struct {
	Name, Slogan string
	Languages    []struct{ ID, Label, Direction string }
	Pages        []drupalContent
	Parts        []drupalContent
	Menus        []struct {
		ID    string
		Items []drupalMenuItem
	}
}

type drupalMenuItem struct {
	Label string
	Items []drupalMenuItem
}

type drupalContent struct {
	ID, Region, Title, Language, TranslationOf, BelongsTo, ShareImage string
	Home                                                              bool
	Sections                                                          []struct{ HTML string }
}

func (c drupalContent) markup() string {
	var out strings.Builder
	for _, s := range c.Sections {
		out.WriteString(s.HTML + "\n")
	}
	return out.String()
}

func isDrupal(out output, slug string) bool {
	root := "studiora_" + slug
	return len(out.files[path.Join(root, root+".info.yml")]) > 0
}

func drupalContentOf(t *testing.T, out output, slug string) drupalSite {
	t.Helper()
	var site drupalSite
	if err := json.Unmarshal(out.files["studiora_"+slug+"_content/content/site.json"], &site); err != nil {
		t.Fatalf("decode Drupal content: %v", err)
	}
	return site
}

var (
	drupalVariable = regexp.MustCompile(`\{\{ studiora\['(.*?)'\] \}\}`)
	drupalMenu     = regexp.MustCompile(`\[studiora-menu\|([^|\]]+)[^\]]*\]`)
)

// drupalPage puts a page together as the theme's Twig template does, with the
// names Drupal fills in. tests/drupal checks the same on a real Drupal.
func drupalPage(t *testing.T, out output, slug, id string) string {
	t.Helper()
	site := drupalContentOf(t, out, slug)
	page := string(out.files["studiora_"+slug+"/templates/layout/page.html.twig"])
	title, body := "", ""
	for _, p := range site.Pages {
		if p.ID == id {
			title, body = p.Title, p.markup()
		}
	}
	page = strings.ReplaceAll(page, "{{ page.content }}", body)
	for _, part := range site.Parts {
		page = strings.ReplaceAll(page, "{{ page."+part.Region+" }}", part.markup())
	}
	page = drupalVariable.ReplaceAllString(page, "$1")
	page = strings.NewReplacer("[studiora-site]", html.EscapeString(site.Name), "[studiora-slogan]", html.EscapeString(site.Slogan),
		"[studiora-title]", html.EscapeString(title), "@studiora@/", "").Replace(page)
	return drupalMenu.ReplaceAllStringFunc(page, func(word string) string {
		items := ""
		for _, menu := range site.Menus {
			if menu.ID == drupalMenu.FindStringSubmatch(word)[1] {
				for _, it := range menu.Items {
					items += "<li><a>" + html.EscapeString(it.Label) + "</a></li>"
				}
			}
		}
		return items
	})
}

func drupalSettingApplied(field, value string, out output, assets map[string][]byte) bool {
	const root = "studiora_coverage/"
	file := func(name string) string { return string(out.files[root+name]) }
	var site drupalSite
	if json.Unmarshal(out.files["studiora_coverage_content/content/site.json"], &site) != nil {
		return false
	}
	switch field {
	case "language":
		return strings.EqualFold(site.Languages[0].ID, value)
	case "direction":
		return site.Languages[0].Direction == value
	case "icon":
		return strings.Contains(file("studiora.json"), `"icon": "`+strings.TrimPrefix(value, "assets/")+`"`) && file(value) == string(assets["icon.svg"])
	case "thumbnail":
		return strings.Contains(file("studiora_coverage.info.yml"), `screenshot: "`+value+`"`) && file(value) == string(assets["preview.png"])
	case "customCss":
		return file("css/custom.css") == value && strings.Contains(file("studiora_coverage.libraries.yml"), "css/custom.css")
	case "customJs":
		return file("js/custom.js") == value && strings.Contains(file("studiora_coverage.libraries.yml"), "js/custom.js: { attributes: { defer: true } }")
	}
	return false
}
