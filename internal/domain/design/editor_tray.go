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

// StepListSchemaVersion protects the authored timeline preference.
const StepListSchemaVersion = 8

// ResourceMenuSchemaVersion protects the menu-backed resource display.
const ResourceMenuSchemaVersion = 9

// DownloadListSchemaVersion protects explicit download choices in the design.
const DownloadListSchemaVersion = 10

// RichListItemSchemaVersion protects typed rich-list details from older editors.
const RichListItemSchemaVersion = 11

// VisitorListSchemaVersion protects native list controls and item category metadata.
const VisitorListSchemaVersion = 12

// PDFDownloadSchemaVersion protects a selected PDF from older raster-only editors.
const PDFDownloadSchemaVersion = 13

// ListStyleSchemaVersion protects project-private reusable list appearance.
const ListStyleSchemaVersion = 14

// ListStyleDefaultSchemaVersion protects explicit project editor defaults.
const ListStyleDefaultSchemaVersion = 15

// PublishedPageListSchemaVersion protects active collection nodes.
const PublishedPageListSchemaVersion = 16

// FixedDividerColorSchemaVersion protects authored literal divider colours.
const FixedDividerColorSchemaVersion = 17

// AdaptiveGridSchemaVersion protects responsive adaptive card grids.
const AdaptiveGridSchemaVersion = 18

// SharedDividerStyleSchemaVersion protects linked line appearance and its private catalog.
const SharedDividerStyleSchemaVersion = 19

// PhotoLabelSchemaVersion protects authored photo caption placement and tone.
const PhotoLabelSchemaVersion = 20

// HorizontalStepSchemaVersion protects the optional authored Step List arrangement.
const HorizontalStepSchemaVersion = 21

// SiteScrollbarSchemaVersion protects saved visitor scrollbar preferences.
const SiteScrollbarSchemaVersion = 22

// TextureOpacitySchemaVersion protects authored pattern opacity.
const TextureOpacitySchemaVersion = 23

// PhotoLabelBackgroundSchemaVersion protects the exact custom colour of a photo label.
const PhotoLabelBackgroundSchemaVersion = 24

// SlideshowNavigationSchemaVersion protects authored visitor controls.
const SlideshowNavigationSchemaVersion = 25

// ScrollToTopStyleSchemaVersion protects authored back-to-top appearance.
const ScrollToTopStyleSchemaVersion = 26

// LabelIconSchemaVersion protects decorative icons attached to authored text.
const LabelIconSchemaVersion = 27

// AuthoringControlsSchemaVersion protects the controls in authoring_controls.go.
const AuthoringControlsSchemaVersion = 28

// TranslationSchemaVersion protects pages that hold their words in several
// languages. An older build would drop the translations when it saves.
const TranslationSchemaVersion = 29

// SectionLanguagesSchemaVersion protects sections that show only in some
// languages. An older build would show them in all of them.
const SectionLanguagesSchemaVersion = 30

const MaxReadableSchemaVersion = SectionLanguagesSchemaVersion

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
	if d.Schema <= MaxReadableSchemaVersion && d.ListStyleDefaults.empty() {
		d.ListStyleDefaults = nil
	}
	d.Schema = d.protectedSchema(d.Schema, true)
	return d
}

// PublishedDesign projects only active content. It does not mutate the saved
// design, its history or any asset data.
func (d Document) PublishedDesign() Document {
	hadPrivateSections := len(d.EditorTray) != 0
	d.EditorTray = nil
	d.ListStyles = nil
	d.ListStyleDefaults = nil
	d.DividerStyles = nil
	if d.Schema >= SharedDividerStyleSchemaVersion && d.Schema <= MaxReadableSchemaVersion {
		d = stripDividerStyleReferences(d)
	}
	if d.Schema == ListStyleSchemaVersion || d.Schema == ListStyleDefaultSchemaVersion || d.Schema == PublishedPageListSchemaVersion || d.Schema == FixedDividerColorSchemaVersion || d.Schema == AdaptiveGridSchemaVersion || d.Schema == SharedDividerStyleSchemaVersion || d.Schema == PhotoLabelSchemaVersion || d.Schema == HorizontalStepSchemaVersion || d.Schema == SiteScrollbarSchemaVersion || d.Schema == TextureOpacitySchemaVersion || d.Schema == PhotoLabelBackgroundSchemaVersion || d.Schema == SlideshowNavigationSchemaVersion || d.Schema == ScrollToTopStyleSchemaVersion || d.Schema == LabelIconSchemaVersion || d.Schema == AuthoringControlsSchemaVersion || d.Schema == TranslationSchemaVersion || d.Schema == SectionLanguagesSchemaVersion {
		d.Schema = d.protectedSchema(SchemaVersion, false)
	} else if d.Schema == EditorTraySchemaVersion {
		d.Schema = SchemaVersion
	} else if hadPrivateSections && d.Schema > EditorTraySchemaVersion && d.Schema <= MaxReadableSchemaVersion {
		d.Schema = d.protectedSchema(SchemaVersion, false)
	}
	return d
}

func hasTextureOpacity(props map[string]string) bool {
	return props["textureOpacity"] != "" || props["textureOpacity@mobile"] != "" ||
		props["textureOpacity@tablet"] != "" || props["textureOpacity@desktop"] != ""
}

// Do one pass when upgrading an old document, regardless of how many
// separately versioned features it contains. Existing versions are sticky.
func (d Document) protectedSchema(floor int, private bool) int {
	found := max(SchemaVersion, floor)
	if d.usesSectionLanguages() {
		return max(found, SectionLanguagesSchemaVersion)
	}
	if d.usesTranslations() {
		found = max(found, TranslationSchemaVersion)
	}
	if d.Tokens.ScrollToTopStyle != "" {
		found = max(found, ScrollToTopStyleSchemaVersion)
	}
	if d.Site != nil && d.Site.Scrollbar != nil {
		found = max(found, SiteScrollbarSchemaVersion)
	}
	if d.Tokens.usesAuthoringControls() || d.navigationUsesAuthoringControls() {
		found = max(found, AuthoringControlsSchemaVersion)
	}
	if found >= AuthoringControlsSchemaVersion {
		return found
	}
	if private && len(d.DividerStyles) != 0 {
		found = max(found, SharedDividerStyleSchemaVersion)
	}
	if private && !d.ListStyleDefaults.empty() {
		found = max(found, ListStyleDefaultSchemaVersion)
	}
	if private && len(d.ListStyles) != 0 {
		found = max(found, ListStyleSchemaVersion)
	}
	if private && len(d.EditorTray) != 0 {
		found = max(found, EditorTraySchemaVersion)
	}
	if hasTextureOpacity(d.Tokens.Body) {
		found = max(found, TextureOpacitySchemaVersion)
	}
	for _, props := range d.Tokens.Elements {
		if hasTextureOpacity(props) {
			found = max(found, TextureOpacitySchemaVersion)
		}
	}
	d.anyDesignNode(func(n Node) bool {
		if n.usesAuthoringControls() {
			found = AuthoringControlsSchemaVersion
			return true
		}
		if n.HasLabelIcon() {
			found = max(found, LabelIconSchemaVersion)
			return false
		}
		if n.HasSlideshowNavigation() {
			found = max(found, SlideshowNavigationSchemaVersion)
			return false
		}
		if n.Type == NodeImage && n.Prop("captionFixedBackground") != "" {
			found = max(found, PhotoLabelBackgroundSchemaVersion)
			return false
		}
		if hasTextureOpacity(n.Props) {
			found = max(found, TextureOpacitySchemaVersion)
		}
		if n.WantsHorizontalSteps() {
			found = max(found, HorizontalStepSchemaVersion)
			return false
		}
		if n.HasPhotoLabelPreference() {
			found = max(found, PhotoLabelSchemaVersion)
			return false
		}
		if private && n.Type == NodeSeparator && n.Prop("dividerStyleRef") != "" {
			found = max(found, SharedDividerStyleSchemaVersion)
			return false
		}
		if n.adaptiveGrid() {
			found = max(found, AdaptiveGridSchemaVersion)
			return false
		}
		if n.Type == NodeSeparator && n.Prop("dividerFixedColor") != "" {
			found = max(found, FixedDividerColorSchemaVersion)
			return false
		}
		if n.Type == NodePublishedPageList {
			found = max(found, PublishedPageListSchemaVersion)
			return false
		}
		if found >= PDFDownloadSchemaVersion {
			// Higher versioned public nodes are handled above.
			return false
		}
		_, rich := n.ListItemDetails()
		switch {
		case n.hasVisitorListMetadata():
			found = max(found, VisitorListSchemaVersion)
		case rich:
			found = max(found, RichListItemSchemaVersion)
		case n.Type == NodeDownloadList:
			found = max(found, DownloadListSchemaVersion)
			if n.needsPDFDownloadSchema() {
				found = max(found, PDFDownloadSchemaVersion)
			}
		case found < ResourceMenuSchemaVersion && n.ResourceMenu():
			found = ResourceMenuSchemaVersion
		case found < StepListSchemaVersion && n.StepListPreference() != "":
			found = StepListSchemaVersion
		case found < DescriptionListSchemaVersion && n.isDescriptionNode():
			found = DescriptionListSchemaVersion
		case found < FeatureListSchemaVersion && (n.FeatureListWanted() || n.HasFeatureState()):
			found = FeatureListSchemaVersion
		case found < ListItemMarkerSchemaVersion && n.ListItemMarker() != "":
			found = ListItemMarkerSchemaVersion
		case found < GridFollowSchemaVersion && n.FollowsParentGridColumns():
			found = GridFollowSchemaVersion
		case found < GridPlacementSchemaVersion && n.hasExplicitGridSpan():
			found = GridPlacementSchemaVersion
		}
		return false
	}, private)
	return found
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
		NodeList, NodeListItem, NodeDescriptionList, NodeDescriptionItem, NodeContactForm, NodeSlideshow, NodeSlide, NodeTabs, NodeTab, NodeChoice, NodeChoiceOption, NodeForm, NodeFormField:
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
