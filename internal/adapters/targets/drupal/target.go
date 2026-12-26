// Package drupal turns a neutral design into a Drupal theme and, for a
// website, a module that brings the pages, menus and files into Drupal as its
// own content.
package drupal

import (
	"crypto/sha256"
	"fmt"
	"strings"

	static "studiora/internal/adapters/targets/html"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

const ID = "drupal"

type Target struct{}

var _ ports.Target = Target{}

// DefaultPins are the versions the live preview of a new project runs.
var DefaultPins = map[string]string{"drupal": "11.5.1", "php": "8.4"}

func (Target) Info() ports.TargetInfo {
	return ports.TargetInfo{
		ID: ID, Name: "Drupal", Status: ports.TargetAvailable, Live: true, Pins: DefaultPins,
		Capabilities: capabilities(),
		Description:  "For Drupal 11 and 12: a theme, and a module that brings in the pages, menus and pictures, ready to edit in Drupal.",
		Kinds:        []project.Kind{project.KindSite, project.KindTheme},
	}
}

func (t Target) Compatibility(src ports.Source) []design.Issue {
	if src.Design == nil {
		return nil
	}
	d := src.Design
	site := src.Kind != project.KindTheme
	install := "Put the theme's folder in Drupal's themes folder and the other one in its modules folder. Then switch on the module under Extend: it brings in the pages, menus and files, and uses the theme."
	if !site {
		install = "Put the folder in Drupal's themes folder and choose the theme under Appearance. Drupal's own pages and main menu appear in it."
	}
	issues := append([]design.Issue{{Path: "target:drupal", Message: install}}, t.Info().UnsupportedSettings(d)...)
	if s := d.Site; s != nil && s.SEO != nil && s.SEO.BaseURL != "" {
		issues = append(issues, design.Issue{Path: "site.seo.baseUrl", Disposition: "fallback", Message: addressNote})
	}

	// "omitted" is listed under what is left out, "fallback" under what arrives differently.
	add := func(at, code, disposition, message string) {
		issues = append(issues, design.Issue{Path: at, Code: code, Disposition: disposition, Message: message})
	}
	var visit func(string, []design.Node)
	visit = func(base string, nodes []design.Node) {
		for i, n := range nodes {
			at := fmt.Sprintf("%s/%d", base, i)
			switch {
			case postNode(n.Type):
				add(at, "drupal-articles", "omitted", fmt.Sprintf("%s (%s)", postsNote, n.Type))
			case n.Type == design.NodeForm:
				add(at, "", "fallback", static.FormDeliveryNote)
			case n.Type == design.NodeContactForm:
				add(at, "", "", contactNote)
			case n.Type == design.NodePublishedPageList:
				add(at, "", "fallback", pageListNote)
			case n.ResourceMenu():
				add(at, "", "fallback", resourceNote)
			}
			visit(at, n.Children)
		}
	}
	for _, p := range d.Pages {
		if !site {
			add("page:"+p.ID, "drupal-theme-only", "omitted", "A theme holds no pages. Export a website project to bring its pages into Drupal.")
		} else if p.Status == design.PagePublished {
			visit("page:"+p.ID, p.Nodes)
		}
	}
	if !site {
		for _, menu := range d.Menus {
			add("menu:"+menu.ID, "drupal-theme-menu", "omitted", "A theme holds no menus. The first menu of the design shows Drupal's main menu.")
		}
	}
	for _, part := range d.Parts {
		visit("part:"+part.ID, part.Nodes)
	}
	for _, tpl := range d.Templates {
		visit("template:"+tpl.ID, tpl.Nodes)
	}
	for _, key := range []string{"post-title", "post-title:hover", "post-meta", "pagination"} {
		if len(d.Tokens.Elements[key]) > 0 {
			add("tokens.elements."+key, "drupal-articles", "omitted", postsNote)
		}
	}
	for _, issue := range static.HostIssues(src) {
		if !site && strings.HasPrefix(issue.Path, "page:") {
			continue
		}
		issues = append(issues, issue)
	}
	return issues
}

func postNode(kind design.NodeType) bool {
	return kind == design.NodePagination || strings.HasPrefix(string(kind), "post-")
}

// Compile builds the theme, and the content module of a website.
func (Target) Compile(src ports.Source) ([]export.Bundle, error) {
	if !src.Kind.HasDesign() {
		return nil, fmt.Errorf("drupal: unsupported kind %q", src.Kind)
	}
	if src.Design == nil {
		return nil, fmt.Errorf("drupal: %s project has no design", src.Kind)
	}
	if !project.ValidSlug(src.Slug) {
		return nil, fmt.Errorf("drupal: invalid project identifier")
	}
	if err := src.Design.Validate(); err != nil {
		return nil, err
	}
	b := builder{src: src, doc: src.Design, theme: machineName(src.Slug)}
	pieces, err := static.TakeApart(src, b.host())
	if err != nil {
		return nil, fmt.Errorf("drupal: %w", err)
	}
	theme, err := b.themeBundle(pieces)
	if err != nil {
		return nil, err
	}
	bundles := []export.Bundle{theme}
	// A theme's pages are only its preview, so the live preview shows them.
	if src.Kind == project.KindSite || src.Live {
		content, err := b.contentBundle(pieces)
		if err != nil {
			return nil, err
		}
		bundles = append(bundles, content)
	}
	if src.Live {
		bundles = append(bundles, buildMark(bundles))
	}
	return bundles, nil
}

// BuildFolder holds the live preview's mark of a build. It sorts after the
// theme and the module, so the mark is written when they are complete.
const BuildFolder = "version"

// buildMark lets the live preview see that a build differs from the last one.
func buildMark(bundles []export.Bundle) export.Bundle {
	sum := sha256.New()
	for _, b := range bundles {
		for _, p := range b.Paths() {
			ref := b.Media[p]
			fmt.Fprintf(sum, "%s\x00%d\x00%s\x00%d\x00%d\x00", p, len(b.Files[p]), ref.Name, ref.Size, ref.Modified.UnixNano())
			sum.Write(b.Files[p])
		}
	}
	return export.Bundle{Files: map[string][]byte{BuildFolder + "/build": fmt.Appendf(nil, "%x\n", sum.Sum(nil))}}
}

// ThemeName is the theme's folder and name in Drupal.
func ThemeName(slug string) string { return machineName(slug) }

// ContentName is the content module's folder and name in Drupal.
func ContentName(slug string) string { return machineName(slug) + contentSuffix }

// machineName is the theme's folder and name in Drupal, where every extension
// shares one namespace of at most 50 characters. It leaves room for the name
// of the content module.
func machineName(slug string) string {
	name := "studiora_" + strings.ReplaceAll(slug, "-", "_")
	if len(name)+len(contentSuffix) <= 50 {
		return name
	}
	sum := sha256.Sum256([]byte(name))
	return fmt.Sprintf("%s_%x", strings.TrimRight(name[:33], "_"), sum[:4])
}
