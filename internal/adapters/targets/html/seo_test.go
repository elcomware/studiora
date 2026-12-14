package html

import (
	"encoding/xml"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestSEOStaticSubfolderSite(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Site = &design.Site{SEO: &design.SiteSEO{BaseURL: "https://example.test/designed/sub", ShareImage: "assets/card.png"}}
	d.Pages[0].SEO = &design.PageSEO{Title: "Café & bakery", Description: `A "fresh" welcome`}
	d.Pages[1].SEO = &design.PageSEO{NoIndex: true, ShareImage: "assets/other.jpg"}
	d.Pages[2].Status = design.PageDraft
	src := ports.Source{Design: d, Assets: map[string][]byte{"card.png": {1}, "other.jpg": {2}}}
	out := compile(t, src)
	for _, want := range []string{
		"<title>Café &amp; bakery</title>", `content="A &#34;fresh&#34; welcome"`,
		`rel="canonical" href="https://example.test/designed/sub/"`,
		`property="og:image" content="https://example.test/designed/sub/assets/card.png"`,
		`name="twitter:card" content="summary_large_image"`,
	} {
		if home := string(out.Files["site/index.html"]); !strings.Contains(home, want) {
			t.Errorf("home missing %s", want)
		}
	}
	about := string(out.Files["site/about/index.html"])
	if !strings.Contains(about, `name="robots" content="noindex, follow"`) ||
		!strings.Contains(about, "https://example.test/designed/sub/assets/other.jpg") {
		t.Error("page-specific sharing image or noindex missing")
	}
	var sitemap struct {
		URLs []string `xml:"url>loc"`
	}
	if err := xml.Unmarshal(out.Files["site/sitemap.xml"], &sitemap); err != nil {
		t.Fatal(err)
	}
	if len(sitemap.URLs) != 1 || sitemap.URLs[0] != "https://example.test/designed/sub/" ||
		!strings.Contains(string(out.Files["site/robots.txt"]), "https://example.test/designed/sub/sitemap.xml") {
		t.Fatalf("sitemap includes drafts or noindex pages: %+v", sitemap)
	}
	// A sitemap entry has one URL, not multiple loc fields in one entry.
	d.Pages[1].SEO.NoIndex = false
	multi := compile(t, src)
	if strings.Count(string(multi.Files["site/sitemap.xml"]), "<url>") != 2 {
		t.Fatal("each indexed page must be a separate sitemap entry")
	}
	src.Preview = true
	preview := compile(t, src)
	if len(preview.Files["site/sitemap.xml"]) != 0 || strings.Contains(string(preview.Files["site/index.html"]), "og:") {
		t.Fatal("canvas exposed public SEO output")
	}
}
