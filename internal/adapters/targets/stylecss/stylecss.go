// Package stylecss turns design style properties (schema batch S1) into CSS
// rules. Targets share it so the canvas, the static site and every CMS draw
// the same style: each target only says how its token variables are named
// and which selector a node's style goes on. It knows no CMS.
//
// Every node with style properties, or with per-device layout props, gets a
// class named after a hash of those properties, so equal styles share one
// rule and output stays stable. Rules are mobile first: the base value, then
// a disjoint mobile-only query, then min-width queries. Hidden is worked out per device
// range so a node hidden on desktop only is never hidden on a phone.
package stylecss

import (
	"fmt"
	"hash/fnv"
	"maps"
	"slices"
	"strings"

	"studiora/internal/domain/design"
)

// Vars names a target's CSS custom properties for token slugs.
type Vars struct {
	Color, Font, Size, Spacing func(slug string) string
}

// Options shape the rules for one target.
type Options struct {
	Vars Vars
	// AssetPrefix is prepended to assets/ paths in background images, so
	// they resolve from wherever the stylesheet is served.
	AssetPrefix string
	// Preview dims hidden content instead of removing it, so the canvas can
	// still select it.
	Preview bool
	// Native Columns can impose an important default; explicit row alignment must outrank it.
	ColumnAlignmentImportant bool
	// ImageFigure means every image sits in a figure, captioned or not, so an
	// uncaptioned photo's own look belongs on the picture inside it.
	ImageFigure bool
	// CentredFlow is the selector of a parent that centres its children. An
	// uncaptioned photo there keeps a full-width figure and starts where the
	// text does, ContentWidth being the width of that text column.
	CentredFlow, ContentWidth string
}

// Styled reports whether a node prop takes part in the node's style class.
func Styled(key string) bool {
	base, dev := design.SplitProp(key)
	if _, ok := design.StyleProps[base]; ok {
		return true
	}
	return base == "dividerFixedColor" && dev == "" || base == "alignItems" || base == "alignSelf" || dev != "" && slices.Contains(design.ResponsiveContentProps, base)
}

// styled is Styled for one node. A Columns gap and an image width are written
// on the element itself, where a device rule could not override them; once
// they differ per device, the base value joins the class as well.
func styled(n design.Node, key string) bool {
	if Styled(key) {
		return true
	}
	if n.Type == design.NodeGroup && (design.BackgroundChoiceProp(key) || design.ViewerColor(key)) {
		return true
	}
	return key == "arrowColor" && n.Type == design.NodeSlideshow || key == "activeColor" && n.Type == design.NodeMenu || key == "lineColor" && n.Type == design.NodeTable || key == "toggleColor" && n.Type == design.NodeDetails || key == "tabsColor" && n.Type == design.NodeTabs || key == "choiceColor" && n.Type == design.NodeChoice || (key == "gap" && n.Type == design.NodeColumns || key == "width" && n.Type == design.NodeImage) && n.VariesPerDevice(key)
}

// Class is the class carrying n's style, or "" when it has none.
func Class(n design.Node) string {
	h := fnv.New32a()
	has := false
	for _, k := range design.SortedKeys(n.Props) {
		if n.Props[k] == "" || !styled(n, k) {
			continue
		}
		has = true
		fmt.Fprintf(h, "%s\x00%s=%s\n", n.Type, k, n.Props[k])
	}
	if !has {
		return ""
	}
	if n.Type == design.NodeImage && captioned(n) {
		// The same settings land on different elements with a caption.
		h.Write([]byte("caption\n"))
		if PhotoLabelClass(n) != "" {
			h.Write([]byte("label\n"))
		}
	}
	return fmt.Sprintf("st-%08x", h.Sum32())
}

// Props returns n's styled props (with device suffixes).
func Props(n design.Node) map[string]string {
	out := map[string]string{}
	for k, v := range n.Props {
		if v != "" && styled(n, k) {
			out[k] = v
		}
	}
	return out
}

func (o Options) value(t design.Tokens, name, val string) string {
	p := design.StyleProps[name]
	switch p.Kind {
	case design.KindColor:
		return o.Vars.Color(val)
	case design.KindFont:
		return o.Vars.Font(val)
	case design.KindFontSize:
		if _, ok := t.Size(val); ok {
			return o.Vars.Size(val)
		}
	case design.KindSpacing:
		if _, ok := t.Spacer(val); ok {
			return o.Vars.Spacing(val)
		}
	case design.KindBox:
		parts := strings.Fields(val)
		for i, part := range parts {
			if _, ok := t.Spacer(part); ok {
				parts[i] = o.Vars.Spacing(part)
			}
		}
		return strings.Join(parts, " ")
	}
	return val
}

var cssName = map[string]string{
	"background": "background-color", "color": "color", "backgroundSize": "background-size",
	"backgroundPosition": "background-position", "padding": "padding", "margin": "margin",
	"borderWidth": "border-width", "borderStyle": "border-style", "borderColor": "border-color",
	"borderRadius": "border-radius", "boxWidth": "width", "boxHeight": "height",
	"minHeight": "min-height", "maxHeight": "max-height", "minWidth": "min-width", "maxWidth": "max-width",
	"fontSize": "font-size", "fontFamily": "font-family", "fontWeight": "font-weight",
	"lineHeight": "line-height", "letterSpacing": "letter-spacing", "textTransform": "text-transform", "textDecoration": "text-decoration", "textWrap": "text-wrap",
	"textAlign": "text-align",
	"position":  "position", "offsetTop": "top", "offsetRight": "right",
	"offsetBottom": "bottom", "offsetLeft": "left", "zIndex": "z-index",
}

var spacingSides = map[string]string{
	"paddingTop": "padding-top", "paddingRight": "padding-right", "paddingBottom": "padding-bottom", "paddingLeft": "padding-left",
	"marginTop": "margin-top", "marginRight": "margin-right", "marginBottom": "margin-bottom", "marginLeft": "margin-left",
}

var spacingAxes = map[string][2]string{
	"paddingX": {"padding-left", "padding-right"}, "paddingY": {"padding-top", "padding-bottom"},
	"marginX": {"margin-left", "margin-right"}, "marginY": {"margin-top", "margin-bottom"},
}

// Declarations turns props without device suffixes into CSS declarations,
// in a stable order. hidden is left to Rules.
func (o Options) Declarations(t design.Tokens, nt design.NodeType, props map[string]string) []string {
	var out, axes, sides []string
	// A fixed height and a minimum are separate CSS properties. Turn off the
	// editor's low-priority empty hint when a box height is authored, without
	// inventing a min-height that would override an authored earlier tier.
	if o.Preview && (nt == design.NodeGroup || nt == design.NodeColumn) && props["boxHeight"] != "" {
		out = append(out, "--studiora-editor-empty-min-block: 0px")
	}
	for _, k := range design.SortedKeys(props) {
		v := props[k]
		if v == "" {
			continue
		}
		if properties, ok := spacingAxes[k]; ok {
			value := o.value(t, k, v)
			axes = append(axes, properties[0]+": "+value, properties[1]+": "+value)
			continue
		}
		if property, ok := spacingSides[k]; ok {
			sides = append(sides, property+": "+o.value(t, k, v))
			continue
		}
		switch k {
		case "dividerFixedColor":
			if nt == design.NodeSeparator && design.ValidDividerColor(v) {
				out = append(out, "--divider-fixed-color: "+v)
			}
		case "hidden", "alignItems":
			// Cross alignment is applied after any layout defaults below.
		case "alignSelf":
			out = append(out, "align-self: "+justifyValue(v))
		case "activeColor":
			out = append(out, "--menu-active: "+o.Vars.Color(v))
		case "toggleColor":
			out = append(out, "--toggle-color: "+o.Vars.Color(v))
		case "choiceColor":
			out = append(out, "--choice-color: "+o.Vars.Color(v))
		case "tabsColor":
			out = append(out, "--tab-color: "+o.Vars.Color(v))
		case "viewerBackground", "viewerColor", "viewerAccent", "viewerMat":
			out = append(out, "--viewer-"+strings.ToLower(strings.TrimPrefix(k, "viewer"))+": "+o.Vars.Color(v))
		case "lineColor":
			out = append(out, "--table-line: "+o.Vars.Color(v))
		case "arrowColor":
			out = append(out, "--arrow-color: "+o.Vars.Color(v))
		case "slidesShown":
			out = append(out, "--slides: "+v)
		case "slideGap":
			out = append(out, "--slide-gap: "+v)
		case "imageFit":
			out = append(out, "object-fit: "+v)
		case "imagePosition":
			out = append(out, "object-position: "+v, "--studiora-photo-position: "+v)
		case "imageFill":
			out = append(out, imageFill)
		case "imageRatio":
			out = append(out, "aspect-ratio: "+AspectRatio(v))
		case "backgroundImage":
			out = append(out, "background-image: "+o.imageURL(v))
		case "shadow":
			out = append(out, "box-shadow: "+design.Shadows[v])
		case "rotate":
			out = append(out, "rotate: "+v+"deg")
		case "gap":
			out = append(out, "--gap: "+v, "gap: "+v)
		case "rowGap":
			axes = append(axes, "row-gap: "+v)
		case "columnGap":
			axes = append(axes, "column-gap: "+v)
		case "width":
			if nt == design.NodeColumn {
				flex := "flex: 0 1 " + v
				if o.ColumnAlignmentImportant {
					// The native block writes its base width inline.
					flex += " !important"
				}
				out = append(out, "--basis: "+v, flex)
			} else {
				out = append(out, "width: "+v)
			}
		case "align":
			out = append(out, "text-align: "+v)
		case "justify":
			out = append(out, "justify-content: "+justifyValue(v))
		case "layout":
			switch v {
			case "row":
				out = append(out, "display: flex", "flex-direction: row", "flex-wrap: wrap")
				if props["alignItems"] == "" {
					out = append(out, "align-items: center")
				}
			case "wrap":
				out = append(out, "display: flex", "flex-direction: row", "flex-wrap: wrap")
				if props["alignItems"] == "" {
					out = append(out, "align-items: start")
				}
			case "grid", "adaptive-grid":
				// Static responsive grid and native WordPress fallback each own
				// display; a generic property rule would override them.
			case "stack":
				out = append(out, "display: flex", "flex-direction: column", "flex-wrap: nowrap")
				if props["alignItems"] == "" {
					out = append(out, "align-items: stretch")
				}
			default:
				out = append(out, "display: block")
			}
		default:
			if name, ok := cssName[k]; ok {
				value := o.value(t, k, v)
				if limit := props["maxFontSize"]; k == "fontSize" && limit != "" {
					value = "min(" + value + ", " + limit + ")"
				}
				out = append(out, name+": "+value)
				if nt == design.NodeQuote && k == "fontSize" {
					out = append(out, "--studiora-quote-font-size: "+value)
				}
			}
		}
	}
	if a := props["alignItems"]; a != "" {
		value := justifyValue(a)
		switch {
		case nt == design.NodeColumns && o.ColumnAlignmentImportant:
			out = append(out, "align-items: "+value+" !important")
		case nt == design.NodeColumns:
			// The columns' own rules apply it only while they form a row.
			out = append(out, "--columns-align: "+value)
		default:
			out = append(out, "align-items: "+value)
		}
	}
	// Resolve a scope's shorthand first, axes next, and sides last. A
	// later device rule still overrides the whole earlier scope.
	out = append(out, axes...)
	out = append(out, sides...)
	if declarations, err := design.ElementDeclarations(props["advancedCss"]); err == nil {
		for _, declaration := range declarations {
			// Retain the scope's normal typed-before-advanced precedence.
			if nt == design.NodeColumns && o.ColumnAlignmentImportant && strings.HasPrefix(declaration, "align-items: ") {
				declaration += " !important"
			}
			out = append(out, declaration)
		}
	}
	return out
}

// NodeRules separates item layout from appearance when a target wraps the
// node (for example, a button link inside a Buttons block).
func (o Options) NodeRules(b *strings.Builder, t design.Tokens, n design.Node, sel, item string) {
	p := Props(n)
	if n.Type == design.NodeImage {
		o.imageRules(b, t, n, sel, p)
		return
	}
	if item != sel {
		directionalMargin := func(key string) bool {
			prop := design.StyleProps[key]
			return prop.Kind == design.KindSpacing && prop.Auto
		}
		moveMargin := false
		for key := range p {
			base, _ := design.SplitProp(key)
			if directionalMargin(base) {
				moveMargin = true
				break
			}
		}
		itemLayout := map[string]string{}
		for k, v := range p {
			base, _ := design.SplitProp(k)
			// A directional margin moves the layout item, not the styled
			// inner link. Move accompanying shorthands too, so margins
			// cascade on a single box. Leave legacy-only margins unchanged.
			if base == "alignSelf" || positionProp(base) || moveMargin && (base == "margin" || directionalMargin(base)) {
				itemLayout[k] = v
				delete(p, k)
			}
		}
		if len(itemLayout) != 0 {
			o.Rules(b, t, n.Type, item, itemLayout)
		}
	}
	o.Rules(b, t, n.Type, sel, p)
}

func positionProp(prop string) bool {
	switch prop {
	case "position", "offsetTop", "offsetRight", "offsetBottom", "offsetLeft", "zIndex":
		return true
	}
	return false
}

func justifyValue(v string) string {
	switch v {
	case "start":
		return "flex-start"
	case "end":
		return "flex-end"
	}
	return v
}

// tierQuery is the media query covering exactly device range i (0 is below
// the first breakpoint), for rules that must not leak into larger devices.
func tierQuery(i int) string {
	bps := design.Breakpoints
	var conds []string
	if i > 0 {
		conds = append(conds, "(min-width: "+bps[i-1].MinWidth+")")
	}
	if i < len(bps) {
		conds = append(conds, "(max-width: "+below(bps[i].MinWidth)+")")
	}
	return strings.Join(conds, " and ")
}

// below returns the width just under a px breakpoint (600px → 599.98px).
func below(px string) string {
	var n float64
	fmt.Sscanf(strings.TrimSuffix(px, "px"), "%g", &n)
	return fmt.Sprintf("%gpx", n-0.02)
}

// Rules writes the rules for sel from props that may carry device
// suffixes.
func (o Options) Rules(b *strings.Builder, t design.Tokens, nt design.NodeType, sel string, props map[string]string) {
	byDev := map[design.Device]map[string]string{}
	for k, v := range props {
		base, dev := design.SplitProp(k)
		if byDev[dev] == nil {
			byDev[dev] = map[string]string{}
		}
		byDev[dev][base] = v
	}
	foldBorderSides(byDev)
	foldFontSize(byDev)
	constrain := func(indent string) {
		fmt.Fprintf(b, "%s%s > * { max-width: var(--content-width); margin-left: auto; margin-right: auto; }\n", indent, childSel(sel))
	}
	depth := UsesBackgroundDepth(props)
	imageSelector := sel
	chosen := props["backgroundMode"] != ""
	if !chosen && props["backgroundVideo"] != "" {
		imageSelector = sel + ":not(." + BackgroundVideoHost + "), " + sel + "." + BackgroundVideoHost + "::before"
	}
	background := map[string]string{}
	tier := func(over, background map[string]string) (ordinary, images []string) {
		if !depth {
			return o.Declarations(t, nt, over), nil
		}
		plain := make(map[string]string, len(over))
		changed := false
		for k, v := range over {
			if BackgroundLayerProp(k) {
				if v != "" {
					background[k] = v
					changed = true
				}
			} else {
				plain[k] = v
			}
		}
		if changed && !chosen {
			images = o.backgroundDeclarations(background)
		}
		return o.Declarations(t, nt, plain), images
	}
	write := func(indent, selector string, declarations []string) {
		if len(declarations) > 0 {
			fmt.Fprintf(b, "%s%s { %s; }\n", indent, selector, strings.Join(declarations, "; "))
		}
	}
	ordinary, images := tier(byDev[""], background)
	write("", sel, ordinary)
	write("", imageSelector, images)
	if chosen {
		o.chosenBackground(sel, background, func(selector string, declarations []string) { write("", selector, declarations) })
	}
	writeEntranceRules(b, sel, "", byDev[""])
	o.writeAppearRules(b, sel, "", byDev[""])
	writeOverride := func(query string, over, backdrop map[string]string) {
		writeEntranceRules(b, sel, query, over)
		o.writeAppearRules(b, sel, query, over)
		ordinary, images := tier(over, backdrop)
		constrained := over["layout"] == "constrained"
		layered := chosen && changesBackground(over)
		if len(ordinary) == 0 && len(images) == 0 && !constrained && !layered {
			return
		}
		fmt.Fprintf(b, "@media %s {\n", query)
		write("  ", sel, ordinary)
		write("  ", imageSelector, images)
		if layered {
			o.chosenBackground(sel, backdrop, func(selector string, declarations []string) { write("  ", selector, declarations) })
		}
		if constrained {
			constrain("  ")
		}
		b.WriteString("}\n")
	}
	withAlignment := func(over map[string]string, inherited string) map[string]string {
		if over["layout"] == "" || over["alignItems"] != "" || inherited == "" {
			return over
		}
		over = maps.Clone(over)
		over["alignItems"] = inherited
		return over
	}
	baseAlignment := byDev[""]["alignItems"]
	mobileQuery := "(width < " + design.Breakpoints[0].MinWidth + ")"
	mobile := byDev[design.DeviceMobile]
	if len(mobile) != 0 {
		// A phone backdrop branches off the base, not into the layers
		// inherited by the cumulative tablet and desktop breakpoints.
		writeOverride(mobileQuery, withAlignment(mobile, baseAlignment), maps.Clone(background))
	}
	inheritedAlignment := baseAlignment
	for _, bp := range design.Breakpoints {
		over := byDev[bp.Device]
		writeOverride("(min-width: "+bp.MinWidth+")", withAlignment(over, inheritedAlignment), background)
		if a := over["alignItems"]; a != "" {
			inheritedAlignment = a
		}
	}

	hidden := "false"
	hide := "display: none !important"
	if o.Preview {
		hide = "opacity: .35; outline: 1px dashed currentColor"
	}
	devs := []design.Device{""}
	for _, bp := range design.Breakpoints {
		devs = append(devs, bp.Device)
	}
	for i, dev := range devs {
		if v := byDev[dev]["hidden"]; v != "" {
			hidden = v
		}
		tierHidden := hidden
		q := tierQuery(i)
		if i == 0 && mobile["hidden"] != "" {
			tierHidden = mobile["hidden"]
			q = mobileQuery
		}
		if tierHidden != "true" {
			continue
		}
		if q != "" {
			fmt.Fprintf(b, "@media %s {\n  %s { %s; }\n}\n", q, sel, hide)
		} else {
			fmt.Fprintf(b, "%s { %s; }\n", sel, hide)
		}
	}
}

// childSel makes "a, b" usable before "> *".
func childSel(sel string) string {
	if strings.Contains(sel, ",") {
		return ":is(" + sel + ")"
	}
	return sel
}

// Rule is a styled node and the class it carries.
type Rule struct {
	Class string
	Node  design.Node
}

// Collect returns one rule per distinct style class in the document, in
// class order.
func Collect(d *design.Document) []Rule {
	seen := map[string]bool{}
	var rules []Rule
	var walk func([]design.Node)
	walk = func(nodes []design.Node) {
		for _, n := range nodes {
			if c := Class(n); c != "" && !seen[c] {
				seen[c] = true
				rules = append(rules, Rule{c, n})
			}
			walk(n.Children)
		}
	}
	for _, p := range d.Parts {
		walk(p.Nodes)
	}
	for _, tpl := range d.Templates {
		walk(tpl.Nodes)
	}
	for _, p := range d.Pages {
		walk(p.Nodes)
	}
	slices.SortFunc(rules, func(a, b Rule) int { return strings.Compare(a.Class, b.Class) })
	return rules
}
