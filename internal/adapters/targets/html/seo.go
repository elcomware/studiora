package html

import (
	"encoding/xml"
	"path"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func staticSEOBase(d *design.Document) string {
	if d.Site != nil && d.Site.SEO != nil {
		base, _ := design.SEOBaseURL(d.Site.SEO.BaseURL)
		return base
	}
	return ""
}

func seoCompatibility(src ports.Source) []design.Issue {
	var out []design.Issue
	base := staticSEOBase(src.Design)
	image := func(scope, ref string) {
		switch {
		case ref == "":
			return
		case !hasAsset(src, ref):
			out = append(out, design.Issue{Path: scope, Message: "The sharing image is missing from the exported assets."})
		case base == "":
			out = append(out, design.Issue{Path: scope, Message: "Set the public website address to include an absolute sharing image URL."})
		}
	}
	if s := src.Design.Site; s != nil && s.SEO != nil {
		image("site.seo.shareImage", s.SEO.ShareImage)
	}
	for _, p := range src.Design.Pages {
		if p.Status == design.PagePublished && p.SEO != nil {
			image("page:"+p.ID+".seo.shareImage", p.SEO.ShareImage)
		}
	}
	return out
}

func (r *renderer) seoHead(p design.Page, title, description string) {
	active := p.SEO != nil
	ref := ""
	if s := r.doc.Site; s != nil && s.SEO != nil {
		active = true
		ref = s.SEO.ShareImage
	}
	if !active || r.src.Preview {
		return
	}
	if p.SEO != nil && p.SEO.ShareImage != "" {
		ref = p.SEO.ShareImage
	}
	base := staticSEOBase(r.doc)
	if base != "" {
		canonical := seoPageURL(base, p)
		r.w("<link rel=\"canonical\" href=\"%s\">\n", esc(canonical))
		r.w("<meta property=\"og:url\" content=\"%s\">\n", esc(canonical))
	}
	if p.SEO != nil && p.SEO.NoIndex {
		r.w("<meta name=\"robots\" content=\"noindex, follow\">\n")
	}
	r.w("<meta property=\"og:type\" content=\"website\">\n")
	r.w("<meta property=\"og:title\" content=\"%s\">\n", esc(title))
	r.w("<meta name=\"twitter:title\" content=\"%s\">\n", esc(title))
	if description != "" {
		r.w("<meta property=\"og:description\" content=\"%s\">\n", esc(description))
		r.w("<meta name=\"twitter:description\" content=\"%s\">\n", esc(description))
	}
	card := "summary"
	if base != "" && hasAsset(r.src, ref) {
		card = "summary_large_image"
		r.w("<meta property=\"og:image\" content=\"%s\">\n", esc(base+ref))
		r.w("<meta name=\"twitter:image\" content=\"%s\">\n", esc(base+ref))
	}
	r.w("<meta name=\"twitter:card\" content=\"%s\">\n", card)
}

func seoPageURL(base string, p design.Page) string {
	if p.Home {
		return base
	}
	return base + p.Slug + "/"
}

func addSitemap(src ports.Source, root string, files map[string][]byte) error {
	base := staticSEOBase(src.Design)
	if base == "" || src.Preview {
		return nil
	}
	type sitemapURL struct {
		Location string `xml:"loc"`
	}
	sitemap := struct {
		XMLName xml.Name     `xml:"urlset"`
		XMLNS   string       `xml:"xmlns,attr"`
		URLs    []sitemapURL `xml:"url"`
	}{XMLNS: "http://www.sitemaps.org/schemas/sitemap/0.9"}
	for _, p := range src.Design.Pages {
		if p.Status == design.PagePublished && (p.SEO == nil || !p.SEO.NoIndex) {
			sitemap.URLs = append(sitemap.URLs, sitemapURL{Location: seoPageURL(base, p)})
		}
	}
	raw, err := xml.MarshalIndent(sitemap, "", "  ")
	if err != nil {
		return err
	}
	files[path.Join(root, "sitemap.xml")] = []byte(xml.Header + string(raw) + "\n")
	files[path.Join(root, "robots.txt")] = []byte("Sitemap: " + base + "sitemap.xml\n")
	return nil
}
