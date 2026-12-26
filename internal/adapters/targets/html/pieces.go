package html

import (
	"fmt"
	"maps"
	"slices"
	"strings"

	"studiora/internal/adapters/targets/backdrop"
	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/adapters/targets/choice"
	"studiora/internal/adapters/targets/consent"
	"studiora/internal/adapters/targets/form"
	"studiora/internal/adapters/targets/photoviewer"
	"studiora/internal/adapters/targets/slideshow"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/adapters/targets/tabs"
	"studiora/internal/adapters/targets/totop"
	"studiora/internal/adapters/targets/visitorlist"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

// Host describes a system that shows this renderer's markup inside its own
// pages, such as a CMS with its own templates, menus and content. Its strings
// are written as they are, so the system can find and fill them.
type Host struct {
	// Root stands for the site's address and ends in a slash. Files follow it
	// as assets/… and downloads/…, pages as their route without a final slash.
	Root string
	// Shell is the CSS selector of the element that holds the page's regions.
	Shell string

	Content   string // where a template shows the page's own sections
	PageTitle string
	SiteTitle string
	Tagline   string
	Languages string // the links to a page's translations

	Part        func(p design.Part) string
	Menu        func(n design.Node, menu design.Menu, gap string) string
	Breadcrumbs func(home, separator string) string
	Contact     func(n design.Node) string
}

// Piece is one part of a site's markup and the managed files it links to.
type Piece struct {
	HTML      string
	Downloads []string
}

// Section is one element at the top level of a page.
type Section struct {
	Piece
	Node design.Node
}

// Pieces is a site's markup, taken apart the way a CMS stores it.
type Pieces struct {
	Pages     map[string][]Section // published pages
	Parts     map[string]Piece
	Templates map[string]Piece
	// ShellClass is the class the shell needs for the site's background video.
	ShellClass string
	CSS        string
	// Scripts and Styles are the files the markup needs, by name.
	Scripts, Styles map[string]string
}

// TakeApart renders a design for a host. Like a static export it leaves out
// drafts, sample copy and unfinished media.
func TakeApart(src ports.Source, host Host) (Pieces, error) {
	src.Preview = false
	d := src.Design
	out := Pieces{Pages: map[string][]Section{}, Parts: map[string]Piece{}, Templates: map[string]Piece{},
		Scripts: map[string]string{}, Styles: map[string]string{}, CSS: stylesheetIn(host.Shell, d, false, src.AssetSize)}
	r := renderer{src: src, doc: d, host: &host, locales: localeGroups(d, false), rootPrefix: host.Root}
	video := r.backgroundVideoSource(d.Tokens.Body["backgroundVideo"])
	out.ShellClass = backgroundVideoClass(video)
	take := func(write func()) Piece {
		r.b.Reset()
		r.selectedDownloads = nil
		write()
		return Piece{HTML: strings.TrimSpace(r.b.String()), Downloads: slices.Sorted(maps.Keys(r.selectedDownloads))}
	}

	var home design.Page
	for _, p := range d.Pages {
		if !r.included(p) {
			continue
		}
		if p.Home || home.ID == "" {
			home = p
		}
		r.startPage(p, r.pageTemplate(p), host.Root, postView{})
		sections := []Section{}
		for i := range p.Nodes {
			r.lazyImages = i > 0
			section := take(func() { r.sequenceNode("page:"+p.ID, p.Nodes, i) })
			if section.HTML != "" {
				sections = append(sections, Section{section, p.Nodes[i]})
			}
		}
		out.Pages[p.ID] = sections
		r.collectFiles(&out)
	}
	for _, part := range d.Parts {
		r.startPage(home, r.pageTemplate(home), host.Root, postView{})
		out.Parts[part.ID] = take(func() { r.nodes("part:"+part.ID, part.Nodes) })
		r.collectFiles(&out)
	}
	for _, tpl := range d.Templates {
		r.startPage(home, tpl, host.Root, postView{})
		out.Templates[tpl.ID] = take(func() {
			r.template(tpl)
			if d.Tokens.ScrollToTop {
				r.w("%s\n", totop.Markup)
			}
			r.writeBackgroundVideo(video)
		})
		r.collectFiles(&out)
	}
	if r.missingDownload != "" {
		return Pieces{}, fmt.Errorf("selected download %q is missing", r.missingDownload)
	}
	return out, nil
}

// HostIssues reports what TakeApart leaves out of a design: drafts, unfinished
// content and missing files. The host reports what it does with the rest.
func HostIssues(src ports.Source) []design.Issue {
	src.Preview = false
	out := append(src.Design.UnfinishedContent(), draftIssues(src.Design)...)
	out = append(out, stylecss.FontIssues(src.Design.Tokens.Fonts, src.AssetSize)...)
	out = append(out, mediaIssues(src)...)
	return append(out, anchorIssues(src)...)
}

// collectFiles adds the scripts and styles of what was rendered since the
// last startPage.
func (r *renderer) collectFiles(out *Pieces) {
	add := func(used bool, name, script string) {
		if used {
			out.Scripts[name] = script
		}
	}
	add(r.shows > 0, slideshow.Script, slideshow.JS)
	add(r.hasGallery, galleryScript, galleryJS)
	add(r.hasCardFilter, cardfilter.Script, cardfilter.JS)
	add(r.opensPhotos, photoviewer.Script, photoviewer.JS)
	add(r.choices > 0, choice.Script, choice.JS)
	add(r.hasForm, form.Script, form.JS)
	add(r.hasTabs, tabs.Script, tabs.JS)
	add(r.hasBackdrop, backdrop.Script, backdrop.JS)
	add(r.hasVisitorList, visitorlist.Script, visitorlist.JS)
	// The host writes the menus, so whether one needs its script is not known
	// from the markup.
	add(r.doc.Any(func(n design.Node) bool { return n.Type == design.NodeMenu && n.Prop("submenu") == "mega" }), megaMenuScript, megaMenuJS)
	add(r.hasConsent, consent.Script, consent.JS)
	if r.hasVisitorList {
		out.Styles[visitorlist.Style] = visitorlist.CSS
	}
}

// partNodes writes a shared region, or the place where the host shows it.
func (r *renderer) partNodes(part design.Part) {
	if r.host != nil {
		r.w("%s\n", r.host.Part(part))
		return
	}
	r.nodes("part:"+part.ID, part.Nodes)
}

func (r *renderer) menuLinks(n design.Node, menu design.Menu, gap string, click, mega bool) {
	if r.host != nil {
		r.b.WriteString(r.host.Menu(n, menu, gap))
		return
	}
	r.topMenu(menu.ID, menu.Items, gap, click, mega)
}

func (r *renderer) siteTitleText() string {
	if r.host != nil {
		return r.host.SiteTitle
	}
	return esc(r.siteName())
}

func (r *renderer) taglineText() string {
	if r.host != nil {
		return r.host.Tagline
	}
	return esc(r.doc.Meta.Description)
}

func (r *renderer) pageTitleText() string {
	if r.host != nil {
		return r.host.PageTitle
	}
	return esc(r.pageCur.Title)
}
