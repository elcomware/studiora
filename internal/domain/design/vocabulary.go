package design

// NodeType names an element in the shared vocabulary. Every target must
// either render each type or report it in its compatibility check.
type NodeType string

const (
	// Layout
	NodeGroup   NodeType = "group"   // container; props: tag, layout, justify, gap (plus style props)
	NodeColumns NodeType = "columns" // children must be column nodes
	NodeColumn  NodeType = "column"  // props: width (e.g. 50%)
	NodeSpacer  NodeType = "spacer"  // props: height
	// Content
	NodeHeading   NodeType = "heading"   // props: text, level (1-6), align
	NodeParagraph NodeType = "paragraph" // props: text, align
	NodeButton    NodeType = "button"    // props: text, page (+ pageAnchor) | url, style (fill|outline|text)
	NodeImage     NodeType = "image"     // props: src, alt, width, caption
	// Site
	NodeSiteTitle        NodeType = "site-title"        // the site's name, linked home; props: level
	NodeLanguageSwitcher NodeType = "language-switcher" // reciprocal visitor links; optional label
	NodeMenu             NodeType = "menu"              // props: menu (menu ID), orientation, overlay, submenu
	// Site, batch S2
	NodeSiteLogo    NodeType = "site-logo"    // the logo image, linked home; props: src, alt, width
	NodeSiteTagline NodeType = "site-tagline" // the site's tagline (meta.description); props: align
	NodeSocialLinks NodeType = "social-links" // children must be social-link nodes; props: justify, size
	NodeSocialLink  NodeType = "social-link"  // one profile; props: service, url, label
	NodeCopyright   NodeType = "copyright"    // "© [from–]year holder"; props: holder, from
	// Content, batch S3
	NodeList            NodeType = "list"          // children must be list-item nodes; props: ordered, start, marker
	NodeListItem        NodeType = "list-item"     // props: text, rich
	NodeDownloadList    NodeType = "download-list" // props: downloadSelection, downloadLabels, downloadSize, downloadDate
	NodeDescriptionList NodeType = "description-list"
	NodeDescriptionItem NodeType = "description-item"
	NodeDetails         NodeType = "details"    // native disclosure; props: summary, open; children: content
	NodeQuote           NodeType = "quote"      // props: text, rich, cite, align
	NodeSeparator       NodeType = "separator"  // a horizontal rule; props: style
	NodeVideo           NodeType = "video"      // a video file; props: src, poster, loop, autoplay
	NodeIcon            NodeType = "icon"       // one of Icons; props: name, size, label
	NodeTable           NodeType = "table"      // children must be table-row nodes; props: caption, header, rowHeaders, lines, lineColor, captionPlacement, captionAlign
	NodeTableRow        NodeType = "table-row"  // children must be table-cell nodes
	NodeTableCell       NodeType = "table-cell" // props: text, rich, align

	// A bounded authored collection projected from published pages.
	NodePublishedPageList NodeType = "published-page-list"

	// Batch S4
	NodeSlideshow    NodeType = "slideshow"     // children must be slide nodes; props: playback and navigation controls
	NodeSlide        NodeType = "slide"         // one slide, any content; only inside slideshow
	NodeChoice       NodeType = "choice"        // a question, children must be choice-option nodes (schema 28)
	NodeChoiceOption NodeType = "choice-option" // one answer; props: text, value (sent instead of the text), chosen
	NodeTabs         NodeType = "tabs"          // children must be tab nodes; props: tabsStyle, tabsPlacement, tabsColor (schema 28)
	NodeTab          NodeType = "tab"           // one tab, any content; props: text, open
	NodeArea         NodeType = "area"          // a named area filled in the CMS (widget area, region, position); props: name, label
	// Batch S6b: embeds that ask the visitor before they load anything
	// from another site.
	NodeMap   NodeType = "map"   // an OpenStreetMap map; props: lat, lng, zoom, label, height
	NodeEmbed NodeType = "embed" // a YouTube or Vimeo video; props: provider, video, title, ratio, start
	// Batch S7 (ADR 0015): posts, designed in templates; their content
	// stays in the CMS.
	NodePostList       NodeType = "post-list"       // the loop; children are the look of one post; props: count, layout, columns, source
	NodePostTitle      NodeType = "post-title"      // props: level, link
	NodePostDate       NodeType = "post-date"       // the post's date
	NodePostAuthor     NodeType = "post-author"     // the post's author
	NodePostExcerpt    NodeType = "post-excerpt"    // props: words
	NodePostImage      NodeType = "post-image"      // the featured image; props: ratio, link
	NodePostCategories NodeType = "post-categories" // the post's categories, linked
	NodePostReadMore   NodeType = "post-read-more"  // a link to the post; props: text
	NodePagination     NodeType = "pagination"      // links to more posts; props: style
	NodeBreadcrumbs    NodeType = "breadcrumbs"     // where the page sits; props: separator, home
	NodeForm           NodeType = "form"            // any content with form-field and choice nodes in it (schema 28); props: text (the send button)
	NodeFormField      NodeType = "form-field"      // one question of a form; props: text, fieldType, fieldRequired, fieldHelp
	NodeContactForm    NodeType = "contact-form"    // optional contact delivery; labels and a privacy page reference
	// Template structure (templates and parts only)
	NodePart      NodeType = "part"       // props: ref (part ID)
	NodeContent   NodeType = "content"    // where the page's own nodes go
	NodePageTitle NodeType = "page-title" // the current page's title
)

// Spec describes a node type's rules.
type Spec struct {
	// Container types may have children.
	Container bool
	// Required props must be non-empty.
	Required []string
	// Allowed lists permitted values for enumerated props.
	Allowed map[string][]string
	// TemplateOnly types may appear only in templates (and parts, for none).
	TemplateOnly bool
	// Props lists the content properties the type accepts besides the
	// style properties every node accepts (StyleProps). Any other property
	// is refused, so no target ever drops one silently.
	Props []string
	// Children, when set, is the only type this container may hold.
	Children NodeType
	// Parent, when set, is the only type this node may be inside.
	Parent NodeType
}

// ListMarkers are portable, cosmetic alternatives for unordered lists.
var ListMarkers = []string{"disc", "circle", "square", "dash", "arrow", "chevron", "check", "cross", "star", "diamond"}

const MaxListLevels = 6

var ListMarkerScales = []string{"", "compact", "large"}
var ListMarkerGaps = []string{"", "small", "wide"}

var ListNumberStyles = []string{"", "decimal", "decimal-leading-zero", "lower-alpha", "upper-alpha", "lower-roman", "upper-roman"}

var alignItemsValues = []string{"", "start", "center", "end", "stretch"}

// ItemAlignmentTypes are rendered as a single identifiable layout item by
// the portable targets. Buttons receive the property on their outer group.
var ItemAlignmentTypes = []NodeType{
	NodeGroup, NodeColumns, NodeColumn, NodeHeading, NodeParagraph, NodeButton,
	NodeImage, NodeVideo, NodeList, NodeQuote, NodeTable, NodeIcon, NodeSeparator, NodeSpacer,
}

var containerWidthValues = []string{"", "content", "wide", "full"}

// Vocabulary is the complete set of node types in schema 1.
var Vocabulary = map[NodeType]Spec{
	NodeGroup: {Container: true, Props: []string{"tag", "layout", "justify", "gap", "alignItems", "containerWidth", "imageTextLayout", "imageTextRole", "imageTextShare", "imageTextTreatment", "imageTextOpacity", "imageTextSide", "imageTextFocal", "imageTextBleed", "imageTextSequence", "sectionCategory", "sectionFrame", "sectionSlot", "faqMode", "pricingData", "galleryLayout", "galleryColumns", "gridColumns", "gridRows", "gridMinCardWidth", "gridCell", "gridColumnSpan", "gridRowSpan", "gridFollowParentColumns", "filterCards", "filterAll", "photoViewer", "viewerSign", "viewerOriginal", "viewerBackground", "viewerColor", "viewerAccent", "viewerMat", "backgroundMode", "backgroundImage2", "backgroundImage3", "backgroundImage4", "backgroundImage5", "backgroundImage6", "backgroundSeconds", "backgroundButton"}, Allowed: map[string][]string{
		"backgroundMode":          append([]string{""}, BackgroundModes...),
		"backgroundButton":        {"", "center", "start"},
		"filterCards":             {"", "true"},
		"photoViewer":             append([]string{""}, PhotoViewers...),
		"viewerSign":              {"", "true"},
		"viewerOriginal":          {"", "true"},
		"imageTextLayout":         imageTextLayouts,
		"imageTextTreatment":      imageTextBehindOptions["imageTextTreatment"],
		"imageTextOpacity":        imageTextBehindOptions["imageTextOpacity"],
		"imageTextSide":           imageTextBehindOptions["imageTextSide"],
		"imageTextFocal":          imageTextBehindOptions["imageTextFocal"],
		"sectionCategory":         sectionCategories,
		"sectionFrame":            sectionFrames,
		"sectionSlot":             sectionSlots,
		"faqMode":                 {"", "single", "multiple"},
		"galleryLayout":           galleryLayouts,
		"galleryColumns":          {"", "2", "3", "4", "5", "6"},
		"imageTextBleed":          {"", "true"},
		"imageTextRole":           {"", "media", "copy"},
		"tag":                     {"", "div", "header", "footer", "main", "section", "aside", "nav"},
		"layout":                  {"", "stack", "row", "constrained", "grid", "adaptive-grid", "wrap"},
		"gridCell":                {"", "true"},
		"gridFollowParentColumns": {"", "true"},
		"justify":                 {"", "start", "center", "end", "space-between"},
		"alignItems":              alignItemsValues,
		"containerWidth":          containerWidthValues,
	}},
	NodeColumns:   {Container: true, Children: NodeColumn, Props: []string{"gap", "alignItems", "containerWidth", "columnSeparators", "mobileColumns", "tabletColumns", "cardHeights"}, Allowed: map[string][]string{"cardHeights": {"", "equal"}, "alignItems": alignItemsValues, "containerWidth": containerWidthValues, "columnSeparators": {"", "true"}, "mobileColumns": {"", "keep", "pairs", "scroll"}, "tabletColumns": {"", "stack"}}},
	NodeColumn:    {Container: true, Parent: NodeColumns, Props: []string{"width"}},
	NodeSpacer:    {Required: []string{"height"}, Props: []string{"height", "dividerSpecimen", "dividerSpace", "dividerSpaceTablet", "dividerSpaceMobile"}, Allowed: map[string][]string{"dividerSpecimen": {"", "true"}}},
	NodeHeading:   {Required: []string{"text"}, Props: []string{"labelIcon", "labelIconPosition", "labelIconGap", "labelIconSize", "sectionSample", "text", "rich", "level", "align"}, Allowed: map[string][]string{"labelIconPosition": {"", "end", "edge"}, "sectionSample": {"", "true"}, "level": {"", "1", "2", "3", "4", "5", "6"}, "align": {"", "left", "center", "right"}}},
	NodeParagraph: {Props: []string{"labelIcon", "labelIconPosition", "labelIconGap", "labelIconSize", "sectionSample", "text", "rich", "align", "filterCount"}, Allowed: map[string][]string{"filterCount": {"", "true"}, "labelIconPosition": {"", "end", "edge"}, "sectionSample": {"", "true"}, "align": {"", "left", "center", "right"}}},
	NodeButton:    {Required: []string{"text"}, Props: []string{"labelIcon", "labelIconPosition", "labelIconGap", "labelIconSize", "text", "page", "pageAnchor", "url", "download", "downloadOpen", "sendChoices", "filterShow", "style"}, Allowed: map[string][]string{"sendChoices": {"", "true"}, "downloadOpen": {"", "true"}, "labelIconPosition": {"", "end", "edge"}, "style": {"", "fill", "outline", "text"}}},
	NodeImage:     {Props: []string{"src", "alt", "width", "caption", "captionPlacement", "captionTone", "captionFixedBackground", "galleryCrop"}, Allowed: map[string][]string{"galleryCrop": galleryCrops, "captionPlacement": {"", "overlay"}, "captionTone": {"", "light", "blue"}}},
	NodeSiteTitle: {Props: []string{"level"}, Allowed: map[string][]string{"level": {"", "0", "1", "2", "3"}}},
	NodeLanguageSwitcher: {Props: []string{"label", "languageNames"}, Allowed: map[string][]string{
		// languageNames: the languages' own names, or their codes (EN, FR).
		"languageNames": {"", "code"},
	}},
	NodeMenu: {Required: []string{"menu"}, Props: []string{"menu", "orientation", "overlay", "submenu", "menuDisplay", "activeStyle", "activeColor", "panelBackdrop", "panelPlacement", "itemGap"}, Allowed: map[string][]string{
		// menuDisplay: rows and tiles (schema 28) draw a panel of shortcuts.
		"menuDisplay": {"", "resources", "rows", "tiles"},
		"orientation": {"", "horizontal", "vertical"},
		// overlay: when the menu collapses behind a toggle button.
		// "tablet" (schema 28) collapses it on phones and tablets.
		"overlay": {"", "mobile", "tablet", "always", "never"},
		// submenu: how nested links open; mega (S7) opens a top-level
		// item's submenu as a wide panel of columns.
		"submenu": {"", "hover", "click", "mega"},
		// activeStyle marks the current page's item and an open submenu.
		"activeStyle": {"", "line", "bold"},
		// panelBackdrop dims the page behind an open Mega panel.
		"panelBackdrop": {"", "dim"},
		// panelPlacement hangs Mega panels from the header around the menu
		// instead of the menu words; "window" also makes them as wide.
		"panelPlacement": {"", "header", "window"},
	}},
	NodeSiteLogo:    {Props: []string{"src", "alt", "width"}},
	NodeSiteTagline: {Props: []string{"align"}, Allowed: map[string][]string{"align": {"", "left", "center", "right"}}},
	NodeSocialLinks: {Container: true, Children: NodeSocialLink, Props: []string{"justify", "size"}, Allowed: map[string][]string{
		"justify": {"", "start", "center", "end"},
		"size":    {"", "small", "normal", "large"},
	}},
	NodeSocialLink: {Required: []string{"service"}, Props: []string{"service", "url", "label"}, Parent: NodeSocialLinks,
		Allowed: map[string][]string{"service": SocialServices}},
	NodeCopyright: {Props: []string{"holder", "from"}},
	NodeList: {Container: true, Props: []string{"ordered", "start", "marker", "markerColor", "markerScale", "markerGap", "markerAlign", "numberStyle", "reversed", "listColumns", "listInlineSeparator", "featureList", "listSteps", "stepLayout", "visitorSearch", "visitorCategories", "visitorInitials", "visitorBatch"}, Allowed: map[string][]string{"ordered": {"", "true"}, "marker": append([]string{""}, ListMarkers...), "markerScale": ListMarkerScales, "markerGap": ListMarkerGaps, "markerAlign": {"", "optical"}, "numberStyle": ListNumberStyles, "reversed": {"", "true"}, "listColumns": {"", "2", "3", "4"}, "listInlineSeparator": {"", "dot", "bar", "slash"}, "featureList": {"", "true"}, "listSteps": {"", "circle", "square", "large"}, "stepLayout": {"", "horizontal"}, "visitorSearch": {"", "true"}, "visitorCategories": {"", "true"}, "visitorInitials": {"", "true"}},
		Children: NodeListItem},
	NodeListItem:     {Container: true, Children: NodeList, Required: []string{"text"}, Props: []string{"sectionSample", "text", "rich", "itemMarker", "featureState", "richItemSummary", "richItemBadge", "richItemImage", "richItemAlt", "richItemAction", "richItemURL", "visitorCategoryKey", "visitorCategoryLabel"}, Allowed: map[string][]string{"sectionSample": {"", "true"}, "itemMarker": append([]string{""}, ListMarkers...), "featureState": {"", "included", "excluded", "partial"}}, Parent: NodeList},
	NodeDownloadList: {Props: []string{"downloadSelection", "downloadLabels", "downloadSize", "downloadDate"}, Allowed: map[string][]string{"downloadSize": {"", "hide"}, "downloadDate": {"", "hide"}}},
	NodeDescriptionList: {Container: true, Children: NodeDescriptionItem, Props: []string{"descriptionLayout"},
		Allowed: map[string][]string{"descriptionLayout": {"", "stack", "columns", "table"}}},
	NodeDescriptionItem: {Container: true, Parent: NodeDescriptionList, Children: NodeParagraph,
		Required: []string{"text"}, Props: []string{"text"}},
	NodeDetails: {Container: true, Required: []string{"summary"}, Props: []string{"labelIcon", "labelIconGap", "labelIconSize", "sectionSample", "summary", "open", "toggleStyle", "toggleMark", "toggleColor"},
		Allowed: map[string][]string{"toggleStyle": {"", "fill", "outline"}, "toggleMark": {"", "none", "arrow", "plus", "play"}, "sectionSample": {"", "true"}, "open": {"", "true"}}},

	NodePublishedPageList: {Props: []string{"pageListLimit", "pageListOrder", "pageListHome", "pageListBadge", "pageListBadgePosition", "pageListEmpty"}},

	NodeQuote: {Required: []string{"text"}, Props: []string{"sectionSample", "text", "rich", "cite", "align"}, Allowed: map[string][]string{"sectionSample": {"", "true"}, "align": {"", "left", "center", "right"}}},
	NodeSeparator: {Props: []string{"style", "dividerKind", "dividerStyle", "dividerShape", "dividerOrnament", "dividerText", "dividerIcon", "dividerImage", "dividerGap", "dividerAlign", "dividerTopic", "dividerFixedColor", "dividerStyleRef"},
		Allowed: map[string][]string{"style": {"", "wide", "dots", "wave"}, "dividerKind": dividerKinds,
			"dividerStyle": dividerStyles, "dividerShape": dividerShapes, "dividerOrnament": dividerOrnaments,
			"dividerAlign": {"", "start", "center", "end"}, "dividerTopic": {"", "true"}}},
	NodeVideo: {Props: []string{"src", "poster", "loop", "autoplay", "ratio"},
		Allowed: map[string][]string{"loop": {"", "true"}, "autoplay": {"", "true"}, "ratio": Ratios}},
	NodeIcon:      {Required: []string{"name"}, Props: []string{"name", "size", "label"}},
	NodeTable:     {Container: true, Props: []string{"caption", "header", "rowHeaders", "lines", "lineColor", "captionPlacement", "captionAlign"}, Allowed: map[string][]string{"captionPlacement": {"", "above"}, "captionAlign": {"", "left", "right"}, "lines": {"", "rows", "none"}, "header": {"", "true"}, "rowHeaders": {"", "true"}}, Children: NodeTableRow},
	NodeTableRow:  {Container: true, Parent: NodeTable, Children: NodeTableCell},
	NodeTableCell: {Props: []string{"text", "rich", "align"}, Allowed: map[string][]string{"align": {"", "left", "center", "right"}}, Parent: NodeTableRow},
	NodeSlideshow: {Container: true, Children: NodeSlide, Props: []string{"transition", "interval", "autoplay", "arrows", "dots", "arrowPlacement", "arrowAppearance", "indicatorStyle", "indicatorPlacement", "navigationTone", "loop", "arrowBackground", "arrowColor"},
		Allowed: map[string][]string{
			"transition":      {"", "slide", "fade"},
			"autoplay":        {"", "true"},
			"arrows":          {"", "hide"},
			"dots":            {"", "hide"},
			"arrowPlacement":  {"", "edge-top", "edge-bottom", "top-start", "top-center", "top-end", "bottom-start", "bottom-center", "bottom-end", "above-start", "above-center", "above-end"},
			"arrowAppearance": {"", "arrow", "plain", "words", "none"},
			"indicatorStyle":  {"", "dashes", "lines", "numbers", "fraction", "none"},
			// indicatorPlacement: "" is centred at the bottom of the slide.
			"indicatorPlacement": {"", "bottom-start", "bottom-end", "top-start", "top-center", "top-end", "below"},
			"navigationTone":     {"", "light"},
			// arrowBackground: "none" shows the arrow alone, over the slide.
			"arrowBackground": {"", "none"},
			// loop: "false" stops at the first and last slide.
			"loop": {"", "false"},
		}},
	NodeSlide: {Container: true, Parent: NodeSlideshow},
	NodeChoice: {Container: true, Children: NodeChoiceOption, Required: []string{"text", "choiceName"},
		Props: []string{"text", "choiceName", "choiceStyle", "choiceWidth", "choiceLabel", "choiceColor"}, Allowed: map[string][]string{
			"choiceStyle": {"", "separate", "marks"},
			"choiceWidth": {"", "full"},
			"choiceLabel": {"", "hidden"},
		}},
	NodeChoiceOption: {Parent: NodeChoice, Required: []string{"text"}, Props: []string{"text", "value", "chosen"}, Allowed: map[string][]string{"chosen": {"", "true"}}},
	NodeTabs: {Container: true, Children: NodeTab, Props: []string{"tabsStyle", "tabsPlacement", "tabsColor"}, Allowed: map[string][]string{
		"tabsStyle":     {"", "pill", "box"},
		"tabsPlacement": {"", "center", "end", "stretch", "side"},
	}},
	NodeTab: {Container: true, Parent: NodeTabs, Required: []string{"text"}, Props: []string{"text", "open"}, Allowed: map[string][]string{"open": {"", "true"}}},
	// An area's children are its default content, shown until the CMS fills it.
	NodeArea: {Container: true, Required: []string{"name"}, Props: []string{"name", "label"}},
	NodeMap:  {Required: []string{"lat", "lng", "label"}, Props: []string{"lat", "lng", "zoom", "label", "height"}},
	NodeEmbed: {Required: []string{"provider", "title"}, Props: []string{"provider", "video", "title", "ratio", "start"},
		Allowed: map[string][]string{"provider": {"youtube", "vimeo"}, "ratio": Ratios}},
	NodePostList: {Container: true, TemplateOnly: true, Props: []string{"count", "layout", "columns", "source"},
		Allowed: map[string][]string{"layout": {"", "list", "grid"}, "columns": {"", "2", "3", "4"}, "source": {"", "current", "latest"}}},
	NodePostTitle:      {TemplateOnly: true, Props: []string{"level", "link"}, Allowed: map[string][]string{"level": {"", "1", "2", "3", "4", "5", "6"}, "link": {"", "true"}}},
	NodePostDate:       {TemplateOnly: true},
	NodePostAuthor:     {TemplateOnly: true},
	NodePostExcerpt:    {TemplateOnly: true, Props: []string{"words"}},
	NodePostImage:      {TemplateOnly: true, Props: []string{"ratio", "link"}, Allowed: map[string][]string{"ratio": Ratios, "link": {"", "true"}}},
	NodePostCategories: {TemplateOnly: true},
	NodePostReadMore:   {TemplateOnly: true, Props: []string{"text"}},
	NodePagination:     {TemplateOnly: true, Props: []string{"style"}, Allowed: map[string][]string{"style": {"", "numbers", "prev-next"}}},
	NodeBreadcrumbs:    {Props: []string{"separator", "home"}, Allowed: map[string][]string{"separator": {"", "›", "/", "»", "|"}}},
	NodeForm: {Container: true, Required: []string{"text"}, Props: []string{"text", "formName", "formThanks", "formEmail", "formStyle"},
		Allowed: map[string][]string{"formStyle": {"", "filled", "line"}}},
	NodeFormField: {Required: []string{"text"}, Props: []string{"text", "fieldType", "fieldRequired", "fieldHelp"}, Allowed: map[string][]string{
		"fieldType": {"", FieldLong, FieldEmail, FieldPhone, FieldNumber, FieldDate, FieldAgree}, "fieldRequired": {"", "true"},
	}},
	NodeContactForm: {Props: []string{"nameLabel", "emailLabel", "messageLabel", "submitLabel", "privacyPage"}},
	NodePart:        {Required: []string{"ref"}, Props: []string{"ref"}, TemplateOnly: true},
	NodeContent:     {TemplateOnly: true},
	NodePageTitle:   {TemplateOnly: true},
}

// Ratios are the aspect ratios of a video or an embed (S6b); "" keeps the
// file's own shape for a video and 16:9 for an embed.
var Ratios = []string{"", "16:9", "4:3", "1:1", "9:16"}

// PostFields are the post nodes valid inside a post-list, or anywhere in
// the "single" template (S7).
var PostFields = []NodeType{NodePostTitle, NodePostDate, NodePostAuthor, NodePostExcerpt, NodePostImage, NodePostCategories, NodePostReadMore}

// PostTemplates are the template IDs that show posts (S7): one post, and
// lists of posts. "index" stays the fallback for both.
var PostTemplates = []string{"single", "archive"}

// CommonProps are content properties every node accepts (S6b): anchor
// gives the element an id that links ("#anchor", a menu item) jump to.
var CommonProps = []string{"anchor", "filterLabels"}

// SocialServices are the profiles a social-link may point to. "link" is
// any other site; "mail" takes a mailto: address.
var SocialServices = []string{
	"bluesky", "facebook", "github", "instagram", "linkedin", "mail", "mastodon",
	"pinterest", "threads", "tiktok", "whatsapp", "x", "youtube", "link",
}

// The group's padding, background and color are now style properties
// (style.go), accepted on every node.
