package design

import (
	"fmt"
	"strings"
)

// MissingMedia marks only a missing source, not an invalid address. The two
// protocol-only values are legacy editor defaults: keep those documents
// writable, but never send those values to a visitor's browser.
func MissingMedia(ref string) bool {
	switch strings.ToLower(strings.TrimSpace(ref)) {
	case "", "http://", "https://":
		return true
	default:
		return false
	}
}

// MediaPlaceholder is the instruction shown instead of an incomplete media
// element. A missing source is recoverable author work, not an invalid design.
func MediaPlaceholder(n Node) (code, message string) {
	switch n.Type {
	case NodeImage, NodeSiteLogo:
		if MissingMedia(n.Prop("src")) {
			return "missing-picture", "Choose a picture."
		}
	case NodeVideo:
		if MissingMedia(n.Prop("src")) {
			return "missing-video", "Choose a video file."
		}
	case NodeEmbed:
		if strings.TrimSpace(n.Prop("video")) == "" {
			return "missing-video-link", "Paste the link of your video."
		}
	case NodeSocialLink:
		if MissingMedia(n.Prop("url")) {
			return "missing-social-link", "Enter the destination for this link."
		}
	}
	return "", ""
}

// UnfinishedMedia names exact places an author can finish. Draft pages can
// be retained in a content bundle as drafts, but their unfinished elements
// are omitted. Published pages and reusable layouts must be ready to export.
func (d Document) UnfinishedMedia() []Issue {
	var out []Issue
	var walk func(string, []Node, bool)
	walk = func(owner string, nodes []Node, blocks bool) {
		for i, node := range nodes {
			path := fmt.Sprintf("%s/%d", owner, i)
			if code, message := MediaPlaceholder(node); code != "" {
				out = append(out, Issue{Path: path, Message: message, Code: code, Blocking: blocks})
			}
			walk(path, node.Children, blocks)
		}
	}
	for _, p := range d.Parts {
		walk("part:"+p.ID, p.Nodes, true)
	}
	for _, t := range d.Templates {
		walk("template:"+t.ID, t.Nodes, true)
	}
	for _, p := range d.Pages {
		walk("page:"+p.ID, p.Nodes, p.Status == PagePublished)
	}
	return out
}
