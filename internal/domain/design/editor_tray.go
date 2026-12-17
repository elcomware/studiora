package design

import (
	"fmt"
	"net/url"
	"strings"
)

// EditorTraySchemaVersion is selected only for projects that keep private
// section content. A build that does not understand the tray must not save it.
const EditorTraySchemaVersion = 2

// GridPlacementSchemaVersion protects explicit grid geometry from older
// editors that cannot preserve those placements during a transaction.
const GridPlacementSchemaVersion = 3

// GridFollowSchemaVersion preserves a nested grid's opt-in even when
// changes in its surrounding layout make it temporarily inactive.
const GridFollowSchemaVersion = 4

// ListItemMarkerSchemaVersion keeps a saved item-level marker safe from
// saved edits in editors that don't understand its property.
const ListItemMarkerSchemaVersion = 5

// FeatureListSchemaVersion protects explicit availability labels and states.
const FeatureListSchemaVersion = 6

// DescriptionListSchemaVersion prevents older builds from rewriting the
// typed paired terms and their definitions.
const DescriptionListSchemaVersion = 7

const MaxReadableSchemaVersion = DescriptionListSchemaVersion

const (
	maxHeldSections   = 16
	maxHeldNodes      = 256
	maxHeldDepth      = 16
	maxHeldValueBytes = 48 * 1024
	maxHeldTotalBytes = 512 * 1024
)

// HeldSectionContent is scoped to its owning page. The first storage slice
// accepts only the authored Hero body, and no media-bearing nodes or references.
type HeldSectionContent struct {
	ID     string `json:"id"`
	PageID string `json:"pageId"`
	Body   Node   `json:"body"`
}

// ForWrite selectively upgrades editor documents without downgrading the
// version once the tray was used. Unknown versions stay unknown for the guard.
func (d Document) ForWrite() Document {
	if d.Schema >= DescriptionListSchemaVersion {
		return d
	}
	if d.usesDescriptionLists(true) {
		d.Schema = DescriptionListSchemaVersion
	} else if d.Schema == FeatureListSchemaVersion || d.usesFeatureLists(true) {
		d.Schema = FeatureListSchemaVersion
	} else if d.Schema == ListItemMarkerSchemaVersion || d.usesItemMarkers(true) {
		d.Schema = ListItemMarkerSchemaVersion
	} else if d.Schema == GridFollowSchemaVersion || d.usesGridFollow(true) {
		d.Schema = GridFollowSchemaVersion
	} else if d.Schema == GridPlacementSchemaVersion || d.hasExplicitGridPlacement() {
		d.Schema = GridPlacementSchemaVersion
	} else if d.Schema == EditorTraySchemaVersion || len(d.EditorTray) > 0 {
		d.Schema = EditorTraySchemaVersion
	} else {
		d.Schema = SchemaVersion
	}
	return d
}

// PublishedDesign projects only active content. It does not mutate the saved
// design, its history or any asset data.
func (d Document) PublishedDesign() Document {
	hadPrivateSections := len(d.EditorTray) != 0
	d.EditorTray = nil
	if d.Schema == DescriptionListSchemaVersion && hadPrivateSections && !d.usesDescriptionLists(false) {
		d.Schema = FeatureListSchemaVersion
	}
	if d.Schema == FeatureListSchemaVersion && hadPrivateSections && !d.usesFeatureLists(false) {
		d.Schema = ListItemMarkerSchemaVersion
	}
	if d.Schema == ListItemMarkerSchemaVersion && hadPrivateSections && !d.usesItemMarkers(false) {
		d.Schema = GridFollowSchemaVersion
	}
	if d.Schema == GridFollowSchemaVersion && hadPrivateSections && !d.usesGridFollow(false) {
		d.Schema = GridPlacementSchemaVersion
	}
	if d.Schema == EditorTraySchemaVersion ||
		(d.Schema == GridPlacementSchemaVersion && hadPrivateSections && !d.hasExplicitGridPlacement()) {
		d.Schema = SchemaVersion
	}
	return d
}

func (v *validator) editorTray() {
	entries := v.doc.EditorTray
	if len(entries) == 0 {
		return
	}
	if v.doc.Schema < EditorTraySchemaVersion {
		v.add("editorTray", "editor tray requires schema %d", EditorTraySchemaVersion)
		return
	}
	if len(entries) > maxHeldSections {
		v.add("editorTray", "private sections exceed the %d-entry limit", maxHeldSections)
		return
	}
	seen := map[string]bool{}
	bytes := 0
	for _, entry := range entries {
		at := "editor-tray:" + entry.ID
		if !idRe.MatchString(entry.ID) {
			v.add(at, "invalid private section id")
			continue
		}
		if seen[entry.ID] {
			v.add(at, "duplicate private section id")
			continue
		}
		seen[entry.ID] = true
		if _, ok := v.doc.Page(entry.PageID); !ok {
			v.add(at, "private content must belong to a page")
			continue
		}
		if entry.Body.Type != NodeGroup || entry.Body.Prop("sectionSlot") != "body" {
			v.add(at, "private content must be a section body")
			continue
		}
		nodes := 0
		if err := checkHeldBody(entry.Body, 0, &nodes, &bytes); err != nil {
			v.add(at, "%s", err)
			continue
		}
		// A distinct validation scope keeps an unpublished anchor separate
		// from a live page anchor with the same name.
		v.nodes(at, []Node{entry.Body}, scopePage)
	}
}

func checkHeldBody(n Node, depth int, nodes, bytes *int) error {
	*nodes += 1
	if depth >= maxHeldDepth || *nodes > maxHeldNodes {
		return fmt.Errorf("private body exceeds its structure limit")
	}
	switch n.Type {
	case NodeGroup, NodeParagraph, NodeHeading, NodeButton, NodeQuote, NodeDetails,
		NodeList, NodeListItem, NodeDescriptionList, NodeDescriptionItem, NodeContactForm, NodeSlideshow, NodeSlide:
	default:
		return fmt.Errorf("private body does not support media or this element type yet: %s", n.Type)
	}
	for key, value := range n.Props {
		*bytes += len(key) + len(value)
		if len(value) > maxHeldValueBytes || *bytes > maxHeldTotalBytes {
			return fmt.Errorf("private body exceeds its text limit")
		}
		canonical, err := url.PathUnescape(value)
		if err != nil {
			canonical = value
		}
		canonical = strings.ToLower(strings.ReplaceAll(canonical, "\\", "/"))
		// The public inventory is not yet able to hide tray-only assets.
		// Refuse asset-bearing drafts outright rather than pretend they are private.
		if strings.Contains(canonical, AssetPrefix) || strings.Contains(canonical, "data:image/") ||
			(value != "" && (strings.HasPrefix(key, "backgroundImage") ||
				strings.HasPrefix(key, "backgroundVideo") || key == "src" || key == "poster" || key == "icon")) {
			return fmt.Errorf("private body does not support local media references yet")
		}
	}
	for _, child := range n.Children {
		if err := checkHeldBody(child, depth+1, nodes, bytes); err != nil {
			return err
		}
	}
	return nil
}
