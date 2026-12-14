package wordpress

import (
	"encoding/json"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestWordPressSEOFollowsImportedPageRecords(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	src.Design.Site = &design.Site{SEO: &design.SiteSEO{BaseURL: "https://example.test/static/", ShareImage: "assets/card.png"}}
	src.Design.Pages[1].SEO = &design.PageSEO{Title: "About & services", Description: "An edited search description", NoIndex: true}
	src.Assets = map[string][]byte{"card.png": {1}}
	out, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(out[0].Files["acme/functions.php"]), "studiora-seo.php") {
		t.Fatal("theme does not load its native SEO support")
	}
	php := string(out[0].Files["acme/studiora-seo.php"])
	for _, hook := range []string{"pre_get_document_title", "wp_head", "wp_robots", "wp_sitemaps_posts_query_args"} {
		if !strings.Contains(php, hook) {
			t.Errorf("theme is missing the native %s hook", hook)
		}
	}
	content := string(out[1].Files["acme-content/content.xml"])
	for _, key := range []string{"_studiora_seo_title", "_studiora_seo_description", "_studiora_seo_noindex"} {
		if !strings.Contains(content, key) {
			t.Errorf("missing imported page field %s", key)
		}
	}
	// Install-time SEO may not match design slugs to unrelated page records,
	// leak the static deployment base, or write site options.
	if strings.Contains(php, "example.test") || strings.Contains(php, "update_option") || strings.Contains(php, "About & services") {
		t.Fatal("the theme must read page-specific metadata from native records")
	}

	src.Live = true
	live, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	var doc liveContent
	if err := json.Unmarshal(live[1].Files["acme-content/pages.json"], &doc); err != nil {
		t.Fatal(err)
	}
	if doc.Pages[1].SEO == nil || !doc.Pages[1].SEO.NoIndex {
		t.Fatal("local preview did not get the same page SEO")
	}
}
