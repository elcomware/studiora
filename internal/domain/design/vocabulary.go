package design

// NodeType names an element in the shared vocabulary. Every target must
// either render each type or report it in its compatibility check.
type NodeType string

const (
	// Layout
	NodeGroup   NodeType = "group"   // container; props: tag, layout, justify, gap, background, color (text colour), padding
	NodeColumns NodeType = "columns" // children must be column nodes
	NodeColumn  NodeType = "column"  // props: width (e.g. 50%)
	NodeSpacer  NodeType = "spacer"  // props: height
	// Content
	NodeHeading   NodeType = "heading"   // props: text, level (1-6), align
	NodeParagraph NodeType = "paragraph" // props: text, align
	NodeButton    NodeType = "button"    // props: text, page | url, style (fill|outline)
	NodeImage     NodeType = "image"     // props: src, alt, width
	// Site
	NodeSiteTitle NodeType = "site-title" // the site's name, linked home; props: level
	NodeMenu      NodeType = "menu"       // props: menu (menu ID)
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
}

// Vocabulary is the complete set of node types in schema 1.
var Vocabulary = map[NodeType]Spec{
	NodeGroup: {Container: true, Allowed: map[string][]string{
		"tag":     {"", "div", "header", "footer", "main", "section", "aside", "nav"},
		"layout":  {"", "stack", "row", "constrained"},
		"justify": {"", "start", "center", "end", "space-between"},
	}},
	NodeColumns:   {Container: true},
	NodeColumn:    {Container: true},
	NodeSpacer:    {Required: []string{"height"}},
	NodeHeading:   {Required: []string{"text"}, Allowed: map[string][]string{"level": {"", "1", "2", "3", "4", "5", "6"}, "align": {"", "left", "center", "right"}}},
	NodeParagraph: {Allowed: map[string][]string{"align": {"", "left", "center", "right"}}},
	NodeButton:    {Required: []string{"text"}, Allowed: map[string][]string{"style": {"", "fill", "outline"}}},
	NodeImage:     {Required: []string{"src"}},
	NodeSiteTitle: {Allowed: map[string][]string{"level": {"", "0", "1", "2", "3"}}},
	NodeMenu:      {Required: []string{"menu"}},
	NodePart:      {Required: []string{"ref"}, TemplateOnly: true},
	NodeContent:   {TemplateOnly: true},
	NodePageTitle: {TemplateOnly: true},
}

// colorProps are props whose value must be a colour token slug.
var colorProps = []string{"background", "color"}
