package html

import (
	"fmt"
	"net/url"
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/ports"
)

const (
	customStylesheet = "studiora-custom.css"
	customScript     = "studiora-custom.js"
)

// hasAsset checks the same file names that Compile can ship.
func hasAsset(src ports.Source, ref string) bool {
	u, err := url.Parse(ref)
	if err != nil {
		return false
	}
	name, local := strings.CutPrefix(u.Path, "assets/")
	_, exists := src.Assets[name]
	return local && exists && safeRel(name) && !export.Excluded(name)
}

func regionIssues(src ports.Source) []design.Issue {
	var issues []design.Issue
	add := func(owner, message string) {
		issues = append(issues, design.Issue{Path: owner, Message: message})
	}
	d := src.Design
	if s := d.Site; s != nil {
		if s.Thumbnail != "" {
			add("site.thumbnail", "Static HTML has no theme preview for the thumbnail.")
		}
		if s.Icon != "" && !hasAsset(src, s.Icon) {
			add("site.icon", fmt.Sprintf("The site icon %q is unavailable in the export.", s.Icon))
		}
	}
	checkVideo := func(owner, ref string, supported bool) {
		if ref == "" {
			return
		}
		if !supported {
			add(owner, "Static HTML cannot render backgroundVideo on this container.")
		} else if strings.HasPrefix(ref, "assets/") && !hasAsset(src, ref) {
			add(owner, fmt.Sprintf("The backgroundVideo file %q is unavailable in the export.", ref))
		}
	}
	checkVideo("tokens.body", d.Tokens.Body["backgroundVideo"], true)
	var walk func(string, []design.Node)
	walk = func(owner string, nodes []design.Node) {
		for i, n := range nodes {
			child := fmt.Sprintf("%s/%d", owner, i)
			checkVideo(child, n.Prop("backgroundVideo"), stylecss.SupportsBackgroundVideo(n.Type))
			walk(child, n.Children)
		}
	}
	for _, part := range d.Parts {
		walk("part:"+part.ID, part.Nodes)
	}
	for _, tpl := range d.Templates {
		walk("template:"+tpl.ID, tpl.Nodes)
	}
	for _, page := range d.Pages {
		walk("page:"+page.ID, page.Nodes)
	}
	return issues
}

func (r *renderer) backgroundVideoSource(ref string) string {
	if strings.HasPrefix(ref, "assets/") && !hasAsset(r.src, ref) {
		return ""
	}
	return r.assetSrc(ref)
}

func backgroundVideoClass(src string) string {
	if src != "" {
		return stylecss.BackgroundVideoHost
	}
	return ""
}

func (r *renderer) writeBackgroundVideo(src string) {
	if src != "" {
		r.b.WriteString(stylecss.BackgroundVideoMarkup(src))
	}
}
