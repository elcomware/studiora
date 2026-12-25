package html

import (
	"fmt"
	"net/url"
	"strings"

	"studiora/internal/adapters/targets/backdrop"
	"studiora/internal/adapters/targets/consent"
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
	_, exists := src.AssetSize(name)
	return local && exists && safeRel(name) && !export.Excluded(name)
}

func regionIssues(src ports.Source) []design.Issue {
	var issues []design.Issue
	if s := src.Design.Site; s != nil && s.Thumbnail != "" {
		issues = append(issues, design.Issue{Path: "site.thumbnail", Message: "Static HTML has no theme preview for the thumbnail."})
	}
	return append(issues, mediaIssues(src)...)
}

// mediaIssues reports pictures and films that are missing or can't be shown.
func mediaIssues(src ports.Source) []design.Issue {
	var issues []design.Issue
	add := func(owner, message string) {
		issues = append(issues, design.Issue{Path: owner, Message: message})
	}
	d := src.Design
	if s := d.Site; s != nil {
		if s.Icon != "" && !hasAsset(src, s.Icon) {
			add("site.icon", fmt.Sprintf("The site icon %q is unavailable in the export.", s.Icon))
		}
	}
	checkVideo := func(owner, ref string, supported bool) {
		if ref == "" {
			return
		}
		if !supported {
			add(owner, "The export cannot show backgroundVideo on this container.")
		} else if strings.HasPrefix(ref, "assets/") && !hasAsset(src, ref) {
			add(owner, fmt.Sprintf("The backgroundVideo file %q is unavailable in the export.", ref))
		}
	}
	checkVideo("tokens.body", d.Tokens.Body["backgroundVideo"], true)
	checkNode := func(owner string, n design.Node) {
		checkVideo(owner, n.Prop("backgroundVideo"), stylecss.SupportsBackgroundVideo(n.Type))
		for _, key := range design.MoreBackgroundImages {
			if ref := n.Prop(key); strings.HasPrefix(ref, "assets/") && !hasAsset(src, ref) {
				add(owner, fmt.Sprintf("The %s file %q is unavailable in the export.", key, ref))
			}
		}
		if n.Type == design.NodeSeparator && n.Prop("dividerKind") == "image" && !hasAsset(src, n.Prop("dividerImage")) {
			add(owner, fmt.Sprintf("The divider image %q is unavailable in the export.", n.Prop("dividerImage")))
		}
		if code, _ := design.MediaPlaceholder(n); code == "" && (n.Type == design.NodeMap || n.Type == design.NodeEmbed) {
			if _, invalid := consent.ForNode(n); invalid != "" {
				add(owner, fmt.Sprintf("The export cannot show this %s with an invalid %s.", n.Type, invalid))
			}
		}
	}
	for _, part := range d.Parts {
		walkNodes("part:"+part.ID, part.Nodes, checkNode)
	}
	for _, tpl := range d.Templates {
		walkNodes("template:"+tpl.ID, tpl.Nodes, checkNode)
	}
	for _, page := range d.Pages {
		walkNodes("page:"+page.ID, page.Nodes, checkNode)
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

// backgroundChoice resolves the files of a group's chosen background and
// leaves out the ones the export lacks; regionIssues reports those.
func (r *renderer) backgroundChoice(n design.Node) (design.BackgroundChoice, bool) {
	choice, ok := n.BackgroundChoice()
	if !ok {
		return choice, false
	}
	choice.Video = r.backgroundVideoSource(choice.Video)
	var slides []string
	for _, slide := range choice.Slides {
		if source := r.backgroundVideoSource(slide); source != "" {
			slides = append(slides, source)
		}
	}
	choice.Slides = slides
	return choice, true
}

func (r *renderer) writeBackgroundChoice(choice design.BackgroundChoice) {
	r.b.WriteString(backdrop.Markup(choice))
	if !choice.Moves() {
		return
	}
	r.hasBackdrop = true
	if r.src.Preview {
		r.b.WriteString(backdrop.CanvasButton(choice, r.doc.PageLanguage(r.pageCur)))
	}
}
