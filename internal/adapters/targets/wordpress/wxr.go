package wordpress

import (
	"encoding/xml"
	"fmt"
	"hash/crc32"
	"path"
	"slices"
	"strings"
	"time"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/ports"
)

const portableOrigin = "https://studiora.invalid"

// The stock importer identifies pages by title, timestamp and post type,
// not by GUID or slug. Give authored pages distinct synthetic timestamps
// without changing their titles, status, order or translation identities.
func portablePageDates(pages []design.Page, year int) map[string]string {
	const windowSeconds = 31 * 24 * 60 * 60
	ids := make([]string, 0, len(pages))
	for _, p := range pages {
		ids = append(ids, p.ID)
	}
	slices.Sort(ids)
	base := time.Date(year, time.January, 1, 0, 0, 0, 0, time.UTC)
	dates := make(map[string]string, len(ids))
	used := make(map[uint32]bool, len(ids))
	for _, id := range ids {
		offset := crc32.ChecksumIEEE([]byte(id)) % windowSeconds
		for used[offset] {
			offset = (offset + 1) % windowSeconds
		}
		used[offset] = true
		dates[id] = base.Add(-time.Duration(offset+1) * time.Second).Format(time.DateTime)
	}
	return dates
}

// WXR has a small, fixed public schema. Prefixes here match WordPress's own
// export and their namespace URIs are declared on the RSS element.
type wxrRSS struct {
	XMLName xml.Name   `xml:"rss"`
	Version string     `xml:"version,attr"`
	Content string     `xml:"xmlns:content,attr"`
	Excerpt string     `xml:"xmlns:excerpt,attr"`
	DC      string     `xml:"xmlns:dc,attr"`
	WP      string     `xml:"xmlns:wp,attr"`
	Channel wxrChannel `xml:"channel"`
}

type wxrChannel struct {
	Title    string    `xml:"title"`
	Link     string    `xml:"link"`
	Language string    `xml:"language"`
	Version  string    `xml:"wp:wxr_version"`
	SiteURL  string    `xml:"wp:base_site_url"`
	BlogURL  string    `xml:"wp:base_blog_url"`
	Author   wxrAuthor `xml:"wp:author"`
	Items    []wxrItem `xml:"item"`
}

type wxrAuthor struct {
	ID          int    `xml:"wp:author_id"`
	Login       string `xml:"wp:author_login"`
	Email       string `xml:"wp:author_email"`
	DisplayName string `xml:"wp:author_display_name"`
}

type wxrText struct {
	Value string `xml:",cdata"`
}

type wxrItem struct {
	Title      wxrText   `xml:"title"`
	Link       string    `xml:"link"`
	Creator    wxrText   `xml:"dc:creator"`
	GUID       string    `xml:"guid"`
	Content    wxrText   `xml:"content:encoded"`
	Excerpt    wxrText   `xml:"excerpt:encoded"`
	ID         int       `xml:"wp:post_id"`
	Date       string    `xml:"wp:post_date"`
	DateGMT    string    `xml:"wp:post_date_gmt"`
	Slug       wxrText   `xml:"wp:post_name"`
	Status     string    `xml:"wp:status"`
	Type       string    `xml:"wp:post_type"`
	Parent     int       `xml:"wp:post_parent"`
	Order      int       `xml:"wp:menu_order"`
	Comment    string    `xml:"wp:comment_status"`
	Ping       string    `xml:"wp:ping_status"`
	Sticky     int       `xml:"wp:is_sticky"`
	Attachment string    `xml:"wp:attachment_url,omitempty"`
	Meta       []wxrMeta `xml:"wp:postmeta,omitempty"`
}

type wxrMeta struct {
	Key   string  `xml:"wp:meta_key"`
	Value wxrText `xml:"wp:meta_value"`
}

// Keep the stock upload allow-list well below WordPress's complete list.
// SVG and other nonstandard theme files still work through theme patterns;
// an export never configures WordPress to accept extra upload types.
func portableMedia(name string) bool {
	switch strings.ToLower(path.Ext(name)) {
	case ".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".ico", ".pdf",
		".mp3", ".m4a", ".wav", ".ogg", ".mp4", ".m4v", ".webm", ".ogv", ".mov":
		return true
	default:
		return false
	}
}

func compilePortableContent(src ports.Source, collectionPreflight bool) (export.Bundle, error) {
	root := ContentRoot(src.Slug)
	files := map[string][]byte{}
	bundle := export.Bundle{Kind: export.KindContent, Root: root, Files: files}
	mediaURLs := map[string]string{}
	omitted := []string{}
	year := src.Year
	if year < 1970 || year > 9999 {
		year = 2000
	}
	// Use a deterministic timestamp; the authored design has no post dates.
	date := fmt.Sprintf("%04d-01-01 00:00:00", year)
	author := wxrAuthor{ID: 1, Login: "studiora-import", DisplayName: "Studiora"}
	entries := []wxrItem{}
	add := func(title, slug, link, kind, status, content string) *wxrItem {
		entries = append(entries, wxrItem{
			Title: wxrText{title}, Link: link, Creator: wxrText{author.Login},
			GUID:    portableOrigin + "/records/" + kind + "/" + slug,
			Content: wxrText{content}, ID: len(entries) + 1, Date: date, DateGMT: date,
			Slug: wxrText{slug}, Status: status, Type: kind, Comment: "closed", Ping: "closed",
		})
		return &entries[len(entries)-1]
	}
	// The importer skips a second attachment with the same title and date, so
	// film.mp4 and film.webp keep their endings.
	stems := map[string]int{}
	for _, name := range src.AssetNames() {
		stems[strings.ToLower(strings.TrimSuffix(name, path.Ext(name)))]++
	}
	for _, name := range src.AssetNames() {
		if themeAsset("assets/"+name) == "" || export.Excluded(name) {
			continue
		}
		if !portableMedia(name) {
			omitted = append(omitted, name)
			continue
		}
		fileURL := portableOrigin + "/media/" + name
		mediaURLs[name] = fileURL
		src.ShipAsset(&bundle, path.Join(root, "media", name), name)
		title := strings.TrimSuffix(name, path.Ext(name))
		if stems[strings.ToLower(title)] > 1 {
			title = name
		}
		i := add(title, name, fileURL, "attachment", "inherit", "")
		i.Attachment = fileURL
	}
	ordinaryAttachments := len(entries)
	type portableDownload struct{ name, alias, url string }
	downloads := []portableDownload{}
	downloadURLs := map[string]string{}
	usedNames := map[string]bool{}
	for name := range mediaURLs {
		usedNames[name] = true
	}
	missingDownload := ""
	registerDownload := func(name string) string {
		if found := downloadURLs[name]; found != "" {
			return found
		}
		if _, ok := src.DownloadInfo(name); !ok {
			if missingDownload == "" {
				missingDownload = name
			}
			return ""
		}
		alias := "download-" + name
		for n := 2; usedNames[alias]; n++ {
			alias = fmt.Sprintf("download-%d-%s", n, name)
		}
		usedNames[alias] = true
		url := portableOrigin + "/media/" + alias
		downloadURLs[name] = url
		downloads = append(downloads, portableDownload{name, alias, url})
		return url
	}
	writer := func() *blockWriter {
		w := newBlockWriter(src)
		w.siteURL = portableOrigin
		w.assetURL = func(name string) string { return mediaURLs[name] }
		return w
	}
	front := ""
	locales := newLocalePlan(src)
	pageDates := portablePageDates(src.Design.Pages, year)
	for order, p := range src.Design.Pages {
		w := writer()
		w.language = src.Design.PageLanguage(p)
		if p.Status == design.PagePublished {
			w.publicGallery = true
			w.downloadSource = &src
			w.downloadURL = registerDownload
		}
		w.nodes(p.Nodes)
		status := "publish"
		if p.Status == design.PageDraft {
			status = "draft"
		}
		i := add(p.Title, p.Slug, w.pageURL(p.ID), "page", status, w.b.String())
		i.Order = order
		i.Date, i.DateGMT = pageDates[p.ID], pageDates[p.ID]
		if p.Template != "" && p.Template != "page" && p.Template != "front-page" {
			i.Meta = []wxrMeta{{Key: "_wp_page_template", Value: wxrText{p.Template}}}
		}
		i.Meta = append(i.Meta, portableSEOMeta(src, p.SEO)...)
		if locales != nil {
			locales.add(src, i, p)
		}
		if p.Home {
			front = p.Title
		}
	}
	for _, m := range src.Design.Menus {
		w := writer()
		w.menuBranch(m.Items, true, false)
		add(m.Name, m.ID, portableOrigin, "wp_navigation", "publish", w.b.String())
	}

	if missingDownload != "" {
		return export.Bundle{}, fmt.Errorf("portable content: selected download %q is missing", missingDownload)
	}
	if len(downloads) != 0 {
		firstDownload := len(entries)
		for _, item := range downloads {
			src.ShipDownload(&bundle, path.Join(root, "media", item.alias), item.name)
			// The stock importer deduplicates by title, date and post type.
			// Use a namespaced title with the extension so guide.pdf and
			// guide.webp (a thumbnail) both import as real attachments.
			i := add("Download: "+item.name, item.alias, item.url, "attachment", "inherit", "")
			i.Attachment = item.url
		}
		// Put the new media before the pages that use it without renumbering other records.
		reordered := make([]wxrItem, 0, len(entries))
		reordered = append(reordered, entries[:ordinaryAttachments]...)
		reordered = append(reordered, entries[firstDownload:]...)
		reordered = append(reordered, entries[ordinaryAttachments:firstDownload]...)
		entries = reordered
	}

	language := "en"
	if src.Design.Site != nil && src.Design.Site.Language != "" {
		language = src.Design.Site.Language
	}
	x := wxrRSS{
		Version: "2.0",
		WP:      "https://wordpress.org/export/1.2/",
		Content: "http://purl.org/rss/1.0/modules/content/",
		Excerpt: "http://wordpress.org/export/1.2/excerpt/",
		DC:      "http://purl.org/dc/elements/1.1/",
		Channel: wxrChannel{
			Title: src.SiteTitle(), Link: portableOrigin, Language: language, Version: "1.2",
			SiteURL: portableOrigin, BlogURL: portableOrigin, Author: author, Items: entries,
		},
	}
	raw, err := xml.MarshalIndent(x, "", "  ")
	if err != nil {
		return export.Bundle{}, fmt.Errorf("WordPress content: %w", err)
	}
	files[path.Join(root, "content.xml")] = append(append([]byte(xml.Header), raw...), '\n')
	readme := portableInstructions(front, omitted, len(mediaURLs) != 0 || len(downloads) != 0)
	if locales != nil {
		if err := locales.write(root, files); err != nil {
			return export.Bundle{}, fmt.Errorf("WordPress page languages: %w", err)
		}
		readme += portableLocaleInstructions
		if collectionPreflight {
			readme += addPublishedPagePreflight(src, locales, root, files)
		}
	}
	files[path.Join(root, "README.md")] = []byte(readme)
	return bundle, nil
}

func portableInstructions(front string, omitted []string, hasMedia bool) string {
	cmd := "wp import content.xml --authors=skip --rewrite_urls"
	if hasMedia {
		cmd += " --source-dir=media"
	}
	lines := []string{
		"# Import the website into WordPress", "",
		"Back up an existing destination. Install and activate the separate Studiora theme, then extract this content bundle.",
		"The theme can run without this import and without Studiora.", "",
		"With WP-CLI (import-command 3.0.0+) and WordPress Importer 0.9.1 or newer, run the following on the destination site, from the extracted folder.",
		"Supply WP-CLI's `--path` if the working folder is not inside the WordPress install.", "",
		"```sh", cmd, "```", "",
		"The placeholder source address is replaced by the destination address. No media server is required; the importer uses the files under media/.",
		"Without WP-CLI, the WordPress admin importer can bring over the XML; it cannot read the local media folder. Use WP-CLI for an automatic local media import.", "",
		"Imported drafts remain drafts. Review imported pages and Navigation records before using them on an existing site.",
		"Page timestamps are synthetic so similarly titled pages stay separate. This import is not an update or merge of earlier imports; verify on staging before importing into a site that already has these pages.",
		"On a fresh site, set Settings → Permalinks to Post name so the default theme links resolve. Preserve the existing permalink policy on an established site.",
		"In Appearance → Editor → Navigation, choose the imported menu on the header where you want to use it.",
	}
	if front != "" {
		lines = append(lines, "In Settings → Reading, choose the imported homepage if desired: "+fmt.Sprintf("%q", strings.Join(strings.Fields(front), " "))+". This export does not change your active homepage.")
	}
	if len(omitted) != 0 {
		lines = append(lines, "", "These files remain theme assets, not Media Library uploads: "+strings.Join(omitted, ", ")+".")
	}
	return strings.Join(lines, "\n") + "\n"
}
