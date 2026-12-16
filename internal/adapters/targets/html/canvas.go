package html

import (
	"fmt"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

var _ ports.CanvasRenderer = Target{}

// RenderCanvas renders one active view from the same renderer used by
// exports. Its stable shell (at the preview root) resolves relative assets
// without reloading when the edited page, slug or saved revision changes.
func (Target) RenderCanvas(src ports.Source, pageID, view string) (ports.CanvasFrame, error) {
	if src.Design == nil || !src.Preview {
		return ports.CanvasFrame{}, fmt.Errorf("html: canvas needs a preview design")
	}
	d := src.Design
	if err := d.Validate(); err != nil {
		return ports.CanvasFrame{}, err
	}
	r := renderer{src: src, doc: d, locales: localeGroups(d, true)}
	p, ok := d.Page(pageID)
	if !ok {
		return ports.CanvasFrame{}, fmt.Errorf("html: canvas page not found")
	}
	var tpl design.Template
	var posts postView
	switch view {
	case "":
		tpl = r.pageTemplate(p)
	case "archive":
		var hasArchive bool
		tpl, hasArchive = postTemplate(d, "archive")
		posts, _ = archiveQueries(tpl)
		posts = archiveFallback(tpl, posts, hasArchive)
		p = design.Page{Title: postsTitle}
	case "single":
		tpl, _ = postTemplate(d, "single")
		post := &design.SamplePosts[0]
		posts.single = post
		p = design.Page{Title: post.Title}
	default:
		return ports.CanvasFrame{}, fmt.Errorf("html: unknown canvas view")
	}
	body, video := r.pageBody(p, tpl, "index.html", posts)
	var direction, custom string
	if d.Site != nil {
		direction = d.PageDirection(p)
		if direction == "" {
			direction = "ltr"
		}
		custom = d.Site.CustomCSS
	}
	return ports.CanvasFrame{Body: body, CSS: stylesheet(d, true, src.AssetSize), CustomCSS: custom,
		Class: backgroundVideoClass(video), Language: d.PageLanguage(p), Direction: direction}, nil
}
