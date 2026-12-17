package design

import (
	"regexp"
	"strconv"
)

// VisitorListOptions are optional published controls on a native List. The
// list's existing anchor is the stable namespace for its shareable state.
type VisitorListOptions struct {
	Anchor                       string
	Search, Categories, Initials bool
	Batch                        int // 0 means no Show more control.
}

// VisitorListOptions returns enabled options. Document.Validate checks the
// underlying stored strings and stable anchor before publishing.
func (n Node) VisitorListOptions() (VisitorListOptions, bool) {
	if n.Type != NodeList {
		return VisitorListOptions{}, false
	}
	batch, _ := strconv.Atoi(n.Prop("visitorBatch"))
	o := VisitorListOptions{
		Anchor: n.Prop("anchor"), Search: n.Prop("visitorSearch") == "true",
		Categories: n.Prop("visitorCategories") == "true", Initials: n.Prop("visitorInitials") == "true",
		Batch: batch,
	}
	return o, o.Search || o.Categories || o.Initials || o.Batch > 0
}

// VisitorListCategory is optional metadata on one direct list item. The key
// stays stable in shareable URLs while the label can use the authored language.
type VisitorListCategory struct {
	Key, Label string
}

func (n Node) VisitorListCategory() VisitorListCategory {
	if n.Type != NodeListItem {
		return VisitorListCategory{}
	}
	return VisitorListCategory{Key: n.Prop("visitorCategoryKey"), Label: n.Prop("visitorCategoryLabel")}
}

func (n Node) hasVisitorListMetadata() bool {
	switch n.Type {
	case NodeList:
		return n.Prop("visitorSearch") != "" || n.Prop("visitorCategories") != "" || n.Prop("visitorInitials") != "" || n.Prop("visitorBatch") != ""
	case NodeListItem:
		return n.VisitorListCategory() != (VisitorListCategory{})
	default:
		return false
	}
}

var visitorCategoryKey = regexp.MustCompile(`^[a-z][a-z0-9-]{0,31}$`)

func (v *validator) visitorMetadata(path string, n Node) {
	if v.doc.Schema < VisitorListSchemaVersion {
		v.add(path, "visitor list requires schema %d", VisitorListSchemaVersion)
	}
	switch n.Type {
	case NodeList:
		if n.Prop("anchor") == "" {
			v.add(path, "visitor list needs an anchor for shareable controls")
		}
		if raw := n.Prop("visitorBatch"); raw != "" {
			count, err := strconv.Atoi(raw)
			if err != nil || count < 1 || count > 50 || strconv.Itoa(count) != raw {
				v.add(path, "visitorBatch must be a whole number from 1 to 50")
			}
		}
		if n.Prop("visitorCategories") == "true" {
			labels := make(map[string]string)
			for _, child := range n.Children {
				c := child.VisitorListCategory()
				if c.Key == "" || c.Label == "" {
					continue
				}
				if first, ok := labels[c.Key]; ok && first != c.Label {
					v.add(path, "visitor category %q must use one label in a list", c.Key)
					continue
				}
				labels[c.Key] = c.Label
			}
		}
	case NodeListItem:
		c := n.VisitorListCategory()
		if c.Key == "" || c.Label == "" {
			v.add(path, "visitor category key and label must be supplied together")
		}
		if c.Key != "" && !visitorCategoryKey.MatchString(c.Key) {
			v.add(path, "visitor category key must be a slug of at most 32 characters")
		}
		if c.Label != "" && !validListDetailText(c.Label, 60, false) {
			v.add(path, "visitor category label must be plain text of at most 60 characters")
		}
	}
}
