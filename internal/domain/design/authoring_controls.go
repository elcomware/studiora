package design

import "strings"

// Schema 28 groups the authoring controls that shipped together: image
// framing, richer gradients, colours with opacity, slideshow counters and
// placement, gallery columns, and buttons that open a page at a section.

// needsAuthoringControls reports a style value only schema 28 understands.
func needsAuthoringControls(base, value string) bool {
	return value != "" && (ImageFrameProp(base) || SlideshowStyleProp(base) || base == "backgroundWidth" || base == "backgroundInset" || base == "backgroundRepeat" ||
		(base == "backgroundPosition" || base == "borderWidth") && strings.Contains(value, " ") || base == "borderSides" || base == "textDecoration" || base == "textWrap" || base == "maxFontSize" || base == "appears" || needsGradientControls(base, value))
}

func propsNeedAuthoringControls(props map[string]string) bool {
	for key, value := range props {
		if base, _ := SplitProp(key); needsAuthoringControls(base, value) {
			return true
		}
	}
	return false
}

func (n Node) usesAuthoringControls() bool {
	if propsNeedAuthoringControls(n.Props) || richUsesWordStyles(n.Prop("rich")) || n.Prop("filterLabels") != "" ||
		n.Prop("labelIconGap") != "" || n.Prop("labelIconSize") != "" || newIcon(n.Prop("labelIcon")) || newIcon(n.Prop("dividerIcon")) || n.Type == NodeIcon && newIcon(n.Prop("name")) {
		return true
	}
	switch n.Type {
	case NodeButton:
		return n.Prop("pageAnchor") != "" || n.Prop("sendChoices") != "" || n.Prop("filterShow") != "" || n.Prop("download") != "" || n.Prop("labelIconPosition") == "edge" || n.TextButton()
	case NodeTable:
		return n.Prop("lines") != "" || n.Prop("lineColor") != "" || n.Prop("captionPlacement") != "" || n.Prop("captionAlign") != ""
	case NodeTabs, NodeTab, NodeChoice, NodeChoiceOption, NodeForm, NodeFormField:
		return true
	case NodeDetails:
		return n.Prop("toggleStyle") != "" || n.Prop("toggleMark") != "" || n.Prop("toggleColor") != "" || n.Prop("labelIcon") != ""
	case NodeDownloadList:
		return n.Prop("downloadLabels") != "" || n.Prop("downloadSize") != "" || n.Prop("downloadDate") != ""
	case NodeColumns:
		return n.StacksOnTablets() || n.Prop("cardHeights") != ""
	case NodeGroup:
		return n.Prop("galleryColumns") != "" || n.Prop("filterCards") != "" || n.Prop("filterAll") != "" || n.usesPhotoViewer() || n.usesBackgroundChoice()
	case NodeParagraph, NodeHeading:
		return n.Prop("filterCount") != "" || n.Prop("labelIconPosition") == "edge"
	case NodeMenu:
		return n.MarksActiveItem() || n.MenuInRows() || n.Prop("panelBackdrop") != "" || n.Prop("panelPlacement") != "" || n.Prop("overlay") == "tablet" || n.Prop("itemGap") != ""
	case NodeLanguageSwitcher:
		return n.Prop("languageNames") != ""
	case NodeSlideshow:
		return n.Prop("indicatorStyle") == "fraction" || n.Prop("indicatorPlacement") != "" ||
			n.Prop("navigationTone") != "" || n.Prop("arrowBackground") != "" || n.Prop("arrowColor") != "" || n.Prop("loop") != "" ||
			n.Prop("arrowAppearance") == "words" || strings.HasPrefix(n.Prop("arrowPlacement"), "above-")
	}
	return false
}

func (t Tokens) usesAuthoringControls() bool {
	if t.RegionGap != "" {
		return true
	}
	for _, color := range t.Colors {
		if translucentHex.MatchString(color.Value) {
			return true
		}
	}
	if propsNeedAuthoringControls(t.Body) {
		return true
	}
	for key, props := range t.Elements {
		if strings.HasPrefix(key, "button-text") && len(props) != 0 || propsNeedAuthoringControls(props) {
			return true
		}
	}
	return false
}

// TextButton reports a button drawn as a text link: words, no box.
func (n Node) TextButton() bool { return n.Type == NodeButton && n.Prop("style") == "text" }

// MarksActiveItem reports a menu that marks the current page and open submenus.
func (n Node) MarksActiveItem() bool {
	return n.Type == NodeMenu && !n.ResourceMenu() && (n.Prop("activeStyle") != "" || n.Prop("activeColor") != "")
}

// MarksActiveMenuItems reports whether any menu in the design does.
func (d Document) MarksActiveMenuItems() bool {
	return d.anyDesignNode(Node.MarksActiveItem, false)
}

// StacksOnTablets reports a row whose columns stay stacked below a desktop.
func (n Node) StacksOnTablets() bool {
	return n.Type == NodeColumns && n.Prop("tabletColumns") == "stack"
}

// LevelsCards reports a row whose columns each hold one card, all as tall as
// the tallest.
func (n Node) LevelsCards() bool {
	return n.Type == NodeColumns && n.Prop("cardHeights") == "equal"
}

// LevelsCards reports whether any row in the design does.
func (d Document) LevelsCards() bool { return d.anyDesignNode(Node.LevelsCards, false) }

// StacksOnTablets reports whether any row in the design does.
func (d Document) StacksOnTablets() bool {
	return d.anyDesignNode(Node.StacksOnTablets, false)
}

// checkAuthoringControls validates the content props of schema 28.
func (v *validator) checkAuthoringControls(path string, n Node) {
	if anchor := n.Prop("pageAnchor"); n.Type == NodeButton && anchor != "" {
		if !slugRe.MatchString(anchor) {
			v.add(path, "a button's section must be an anchor like our-team, got %q", anchor)
		}
		if n.Prop("page") == "" {
			v.add(path, "a button's section needs a page")
		}
	}
	if n.Type == NodeGroup && n.Prop("galleryColumns") != "" && n.GalleryLayout() == "" {
		v.add(path, "galleryColumns belongs only to a configured gallery section")
	}
	for key, owner := range map[string]NodeType{"arrowColor": NodeSlideshow, "activeColor": NodeMenu, "lineColor": NodeTable, "toggleColor": NodeDetails, "tabsColor": NodeTabs, "choiceColor": NodeChoice} {
		if color := n.Prop(key); n.Type == owner && color != "" {
			if _, ok := v.doc.Tokens.Color(color); !ok {
				v.add(path, "%s must be a site palette token", key)
			}
		}
	}
	v.cardFilter(path, n)
	v.photoViewer(path, n)
	v.choice(path, n)
	v.form(path, n)
	v.backgroundChoice(path, n)
	if v.doc.Schema < AuthoringControlsSchemaVersion && n.usesAuthoringControls() {
		v.add(path, "these controls require schema %d", AuthoringControlsSchemaVersion)
	}
}

// OpaqueHex is a colour's #rrggbb part, without any opacity.
func OpaqueHex(value string) string {
	if translucentHex.MatchString(value) {
		return value[:7]
	}
	return strings.ToLower(value)
}
