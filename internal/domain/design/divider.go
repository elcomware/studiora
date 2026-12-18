package design

import (
	"regexp"
	"strings"
	"unicode/utf8"
)

var dividerKinds = []string{"", "line", "text", "icon", "image", "shape", "decorative"}
var dividerStyles = []string{"", "solid", "dashed", "dotted", "double", "groove", "fade"}
var dividerShapes = []string{"", "wave", "trough", "slant", "rise", "curve", "arch", "steps", "stairs", "zigzag", "teeth", "cloud", "torn"}
var dividerOrnaments = []string{"", "triple", "diamonds", "split", "braid", "pips", "bracket", "stitch", "ripple"}
var dividerRaster = regexp.MustCompile(`^assets/(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?i:png|jpe?g|webp|gif|avif)$`)

func (v *validator) checkDivider(path string, n Node) {
	v.sharedDividerLink(path, n)
	kind := n.Prop("dividerKind")
	applies := map[string]bool{
		"dividerStyle": kind != "" && kind != "shape" && kind != "decorative",
		"dividerShape": kind == "shape", "dividerOrnament": kind == "decorative",
		"dividerText": kind == "text", "dividerIcon": kind == "icon", "dividerImage": kind == "image",
		"dividerGap":   kind == "text" || kind == "icon" || kind == "image",
		"dividerAlign": kind != "", "dividerTopic": kind != "", "dividerFixedColor": kind == "line",
	}
	for _, prop := range SortedKeys(n.Props) {
		if allowed, relevant := applies[prop]; relevant && !allowed && n.Prop(prop) != "" {
			v.add(path, "%s does not apply to this divider kind", prop)
		}
	}
	switch kind {
	case "text":
		text := strings.TrimSpace(n.Prop("dividerText"))
		if text == "" || utf8.RuneCountInString(text) > 90 {
			v.add(path, "text dividers need 1 to 90 characters")
		}
	case "icon":
		icon := n.Prop("dividerIcon")
		if _, known := Icons[icon]; !known {
			v.add(path, "dividerIcon must be a built-in icon, got %q", icon)
		}
	case "image":
		if src := n.Prop("dividerImage"); !dividerRaster.MatchString(src) || strings.Contains(src, "..") {
			v.add(path, "dividerImage must be a local raster image under assets/")
		}
	case "shape", "decorative":
		prop := "dividerShape"
		if kind == "decorative" {
			prop = "dividerOrnament"
		}
		if n.Prop(prop) == "" {
			v.add(path, "%s divider needs a %s value", kind, prop)
		}
	}
	if color := n.Prop("dividerFixedColor"); color != "" {
		if v.doc.Schema < FixedDividerColorSchemaVersion {
			v.add(path, "fixed divider colour requires schema %d", FixedDividerColorSchemaVersion)
		}
		if !ValidDividerColor(color) {
			v.add(path, "dividerFixedColor must contain six hexadecimal digits with a leading #")
		}
	}
	if gap := n.Prop("dividerGap"); gap != "" {
		if reason := v.doc.Tokens.checkStyle("dividerGap", StyleProp{Kind: KindSpacing}, gap); reason != "" {
			v.add(path, "%s", reason)
		}
	}
}

// ValidDividerColor checks an opaque literal, not a palette slug or a CSS expression.
func ValidDividerColor(value string) bool { return hexRe.MatchString(value) }

// DividerRecipe is true only for new configured separators and gallery
// spacers. Plain and legacy wave separators retain their exact representation.
func (n Node) DividerRecipe() bool {
	return n.Type == NodeSeparator && n.Prop("dividerKind") != "" ||
		n.Type == NodeSpacer && n.Prop("dividerSpecimen") == "true"
}

func (n Node) DividerStyle() string {
	if style := n.Prop("dividerStyle"); style != "" {
		return style
	}
	return "solid"
}

// DividerGap resolves a validated spacing token or a literal CSS length.
func DividerGap(tokens Tokens, value string) string {
	if token, ok := tokens.Spacer(value); ok {
		return token.Value
	}
	if strings.TrimSpace(value) == "" {
		return "0.75rem"
	}
	return value
}

// UsesDividerRecipes leaves legacy output untouched when no new divider is authored.
func (d *Document) UsesDividerRecipes() bool {
	return d.usesDividerDecoration(Node.DividerRecipe)
}

func (n Node) ColumnSeparators() bool {
	return n.Type == NodeColumns && n.Prop("columnSeparators") == "true"
}

func (d *Document) UsesColumnSeparators() bool {
	return d.usesDividerDecoration(Node.ColumnSeparators)
}

func (d *Document) usesDividerDecoration(matches func(Node) bool) bool {
	var check func([]Node) bool
	check = func(nodes []Node) bool {
		for _, n := range nodes {
			if matches(n) || check(n.Children) {
				return true
			}
		}
		return false
	}
	for _, p := range d.Parts {
		if check(p.Nodes) {
			return true
		}
	}
	for _, t := range d.Templates {
		if check(t.Nodes) {
			return true
		}
	}
	for _, p := range d.Pages {
		if check(p.Nodes) {
			return true
		}
	}
	return false
}
