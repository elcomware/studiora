package wordpress

import (
	"encoding/json"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/ports"
)

// The live content bundle carries a site's pages into the running local
// WordPress, where the companion plugin syncs them
// (includes/class-studiora-content.php). Portable exports use WXR instead.
// The format is a contract between this file and the companion plugin;
// see docs/contracts/wordpress-content.md.
const (
	// ContentFile is the file the companion plugin reads.
	ContentFile = "pages.json"
	// ContentGuestDir is where the runtime mounts the bundle, under wp-content.
	ContentGuestDir = "studiora-content"
	// ContentVersion is the format version; the plugin ignores newer ones.
	ContentVersion = 1
)

// ContentRoot is the content bundle's folder in the build output.
func ContentRoot(slug string) string { return slug + "-content" }

// LivePage is one page in pages.json.
type LivePage struct {
	// ID is the design page id; the plugin finds the WordPress page by it,
	// so renaming a slug updates the page instead of making a new one.
	ID       string          `json:"id"`
	Slug     string          `json:"slug"`
	Title    string          `json:"title"`
	Status   string          `json:"status"` // "publish" or "draft"
	Front    bool            `json:"front,omitempty"`
	Template string          `json:"template,omitempty"` // custom page template id
	Content  string          `json:"content"`            // serialized block markup
	SEO      *design.PageSEO `json:"seo,omitempty"`
	Language *pageVersion    `json:"language,omitempty"`
}

type liveContent struct {
	Version int `json:"version"`
	// Title is the site title; the plugin sets it when it changes.
	Title string     `json:"title,omitempty"`
	Pages []LivePage `json:"pages"`
	// Media are the website's own files, for the Media Library.
	Media []LiveMedia `json:"media,omitempty"`
}

func compileLiveContent(src ports.Source) (export.Bundle, error) {
	d := src.Design
	out := liveContent{Version: ContentVersion, Title: src.SiteTitle(), Pages: []LivePage{}, Media: liveMedia(src)}
	for _, p := range d.Pages {
		w := newBlockWriter(src)
		w.language = d.PageLanguage(p)
		w.nodes(p.Nodes)
		status := "publish"
		if p.Status == design.PageDraft {
			status = "draft"
		}
		tpl := p.Template
		if tpl == "page" || tpl == "front-page" {
			tpl = ""
		}
		seo := p.SEO
		if seo != nil {
			checked := *seo
			checked.ShareImage = themeSEOImage(src, seo.ShareImage)
			seo = &checked
		}
		var language *pageVersion
		if hasLocales(d) {
			version := versionOf(src, p)
			language = &version
		}
		out.Pages = append(out.Pages, LivePage{
			ID: p.ID, Slug: p.Slug, Title: p.Title, Status: status, Front: p.Home,
			Template: tpl, Content: w.b.String(), SEO: seo, Language: language,
		})
	}
	b, err := json.MarshalIndent(out, "", "  ")
	if err != nil {
		return export.Bundle{}, err
	}
	root := ContentRoot(src.Slug)
	return export.Bundle{Kind: export.KindContent, Root: root, Version: themeVersion(src),
		Files: map[string][]byte{root + "/" + ContentFile: b}}, nil
}
