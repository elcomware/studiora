package design

import (
	"fmt"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
)

// Style properties (schema batch S1, docs/contracts/README.md §2.1).
//
// Every node accepts the style properties in StyleProps. A style property
// may carry a device suffix, "padding@tablet", to override the base value
// from that breakpoint up. The base applies everywhere, while @mobile
// is an optional override only below the tablet breakpoint.

// Device is a breakpoint name used as a property suffix.
type Device string

const (
	DeviceMobile  Device = "mobile"
	DeviceTablet  Device = "tablet"
	DeviceDesktop Device = "desktop"
)

// Breakpoint is the minimum viewport width at which a device's overrides
// apply. Targets emit min-width media queries (or the CMS equivalent).
type Breakpoint struct {
	Device   Device
	MinWidth string
}

// Cumulative minimum-width breakpoints in ascending order. Mobile-only
// declarations are bounded by the first breakpoint instead.
var Breakpoints = []Breakpoint{{DeviceTablet, "600px"}, {DeviceDesktop, "1024px"}}

// StyleKind says how a style value is written and checked.
type StyleKind int

const (
	KindColor        StyleKind = iota // colour token slug
	KindLength                        // one CSS length
	KindBox                           // 1-4 lengths or spacing slugs (padding, margin, radius)
	KindEnum                          // one of Values
	KindFontSize                      // font-size token slug or a CSS length
	KindFont                          // font token slug
	KindNumber                        // unitless number, e.g. line height
	KindImage                         // safe URL or a file under assets/
	KindVideo                         // safe URL or a file under assets/, .mp4 .webm or .ogv (S5)
	KindAngle                         // whole degrees from -180 to 180 (S6b)
	KindPercent                       // whole percent from 0 to 100, without %
	KindSpacing                       // one length or spacing token on a side or axis
	KindOffset                        // auto or a signed length
	KindStack                         // bounded signed stacking order or auto
	KindDeclarations                  // scoped CSS declarations
	KindTurn                          // whole degrees from 0 to 359
)

// StyleProp describes one style property.
type StyleProp struct {
	Kind StyleKind
	// Values lists the allowed values of an enum ("" is always allowed).
	Values []string
	// Auto allows "auto" in a box value (margins).
	Auto bool
}

// StyleProps is the complete set of style properties. Targets must
// compile each one or report it in their compatibility check.
var StyleProps = map[string]StyleProp{
	"background":      {Kind: KindColor},
	"color":           {Kind: KindColor},
	"backgroundImage": {Kind: KindImage},
	"backgroundSize":  {Kind: KindEnum, Values: []string{"cover", "contain", "auto"}},
	// Schema 28: the corners, a width of the author's own (it wins over
	// backgroundSize), repeating, and the distance from the named edges.
	"backgroundPosition": {Kind: KindEnum, Values: []string{"center", "top", "bottom", "left", "right", "top left", "top right", "bottom left", "bottom right"}},
	"backgroundWidth":    {Kind: KindLength},
	"backgroundInset":    {Kind: KindLength},
	"backgroundRepeat":   {Kind: KindEnum, Values: []string{"no-repeat", "repeat", "repeat-x", "repeat-y"}},
	"padding":            {Kind: KindBox},
	"margin":             {Kind: KindBox, Auto: true},
	"paddingTop":         {Kind: KindSpacing},
	"paddingRight":       {Kind: KindSpacing},
	"paddingBottom":      {Kind: KindSpacing},
	"paddingLeft":        {Kind: KindSpacing},
	"paddingX":           {Kind: KindSpacing},
	"paddingY":           {Kind: KindSpacing},
	"marginTop":          {Kind: KindSpacing, Auto: true},
	"marginRight":        {Kind: KindSpacing, Auto: true},
	"marginBottom":       {Kind: KindSpacing, Auto: true},
	"marginLeft":         {Kind: KindSpacing, Auto: true},
	"marginX":            {Kind: KindSpacing, Auto: true},
	"marginY":            {Kind: KindSpacing, Auto: true},
	// One width, or up to four like padding (schema 28).
	"borderWidth": {Kind: KindBox},
	"borderStyle": {Kind: KindEnum, Values: []string{"none", "solid", "dashed", "dotted"}},
	// Schema 28: the edges that carry the border; every edge when empty, and
	// "all" undoes the edges a site default or a smaller screen chose.
	"borderSides":  {Kind: KindEnum, Values: []string{"all", "top", "right", "bottom", "left", "top bottom"}},
	"borderColor":  {Kind: KindColor},
	"borderRadius": {Kind: KindBox},
	"shadow":       {Kind: KindEnum, Values: []string{"none", "small", "medium", "large"}},
	// Box dimensions are independent of a column basis or media attributes.
	"boxWidth":      {Kind: KindLength},
	"boxHeight":     {Kind: KindLength},
	"minWidth":      {Kind: KindLength},
	"maxHeight":     {Kind: KindLength},
	"minHeight":     {Kind: KindLength},
	"maxWidth":      {Kind: KindLength},
	"rowGap":        {Kind: KindLength},
	"columnGap":     {Kind: KindLength},
	"fontSize":      {Kind: KindFontSize},
	"maxFontSize":   {Kind: KindLength}, // stops a fontSize in vw on wide windows
	"fontFamily":    {Kind: KindFont},
	"fontWeight":    {Kind: KindEnum, Values: []string{"100", "200", "300", "400", "500", "600", "700", "800", "900"}},
	"lineHeight":    {Kind: KindNumber},
	"letterSpacing": {Kind: KindLength},
	"textTransform": {Kind: KindEnum, Values: []string{"none", "uppercase", "lowercase", "capitalize"}},
	// Schema 28: underline or not, mostly for buttons and links.
	"textDecoration": {Kind: KindEnum, Values: []string{"none", "underline"}},
	// Schema 28: lines of about the same length, for headings.
	"textWrap":  {Kind: KindEnum, Values: []string{"wrap", "balance"}},
	"textAlign": {Kind: KindEnum, Values: []string{"left", "center", "right"}},
	// hidden hides the node, usually per device: "hidden@desktop": "true".
	"hidden":    {Kind: KindEnum, Values: []string{"true", "false"}},
	"position":  {Kind: KindEnum, Values: []string{"static", "relative", "absolute", "sticky", "fixed"}},
	"offsetTop": {Kind: KindOffset}, "offsetRight": {Kind: KindOffset},
	"offsetBottom": {Kind: KindOffset}, "offsetLeft": {Kind: KindOffset},
	"zIndex": {Kind: KindStack},
	// Schema 28: "scrolled" keeps an element away until the visitor has
	// scrolled down a little, for things that float over the page.
	"appears":     {Kind: KindEnum, Values: []string{"always", "scrolled"}},
	"advancedCss": {Kind: KindDeclarations},
	// Image framing (schema 28, image_frame.go): how a photo fills its box.
	"imageFit": {Kind: KindEnum, Values: []string{"cover", "contain", "fill"}},
	// Schema 28, slideshows only: how many slides show at once, and the space between.
	"slidesShown":   {Kind: KindEnum, Values: []string{"1", "2", "3", "4", "5", "6"}},
	"slideGap":      {Kind: KindLength},
	"imageRatio":    {Kind: KindEnum, Values: []string{"natural", "1:1", "4:3", "3:2", "16:9", "21:9", "3:4", "2:3", "9:16"}},
	"imagePosition": {Kind: KindEnum, Values: []string{"center", "top", "bottom", "left", "right", "top left", "top right", "bottom left", "bottom right"}},
	// S5: region depth (atlas Effects, Texture, Fixed/Scroll, Video).
	"gradientFrom":  {Kind: KindColor},
	"gradientTo":    {Kind: KindColor},
	"gradientAngle": {Kind: KindTurn},
	// Schema 28 (gradient.go): a third colour, colour positions and a radial shape.
	"gradientType":             {Kind: KindEnum, Values: []string{"linear", "radial"}},
	"gradientVia":              {Kind: KindColor},
	"gradientFromStop":         {Kind: KindPercent},
	"gradientViaStop":          {Kind: KindPercent},
	"gradientToStop":           {Kind: KindPercent},
	"texture":                  {Kind: KindEnum, Values: []string{"dots", "grid", "lines", "diagonal", "cross"}},
	"textureOpacity":           {Kind: KindPercent},
	"textureTone":              {Kind: KindEnum, Values: []string{"dark", "light"}},
	"backgroundAttachment":     {Kind: KindEnum, Values: []string{"scroll", "fixed"}},
	"backgroundVideo":          {Kind: KindVideo},
	"backgroundOverlay":        {Kind: KindColor},
	"backgroundOverlayOpacity": {Kind: KindPercent},
	// S6b: rotation and entrance animation (atlas: Angle, Entrance effects).
	// An animation plays once as the page opens, never with
	// prefers-reduced-motion; animationDelay is in milliseconds.
	"rotate":         {Kind: KindAngle},
	"animation":      {Kind: KindEnum, Values: []string{"fade", "rise", "zoom", "slide-left", "slide-right"}},
	"animationDelay": {Kind: KindEnum, Values: []string{"0", "150", "300", "600", "1000"}},
}

// WholeProps are style properties that cannot differ per device and apply
// to containers (and tokens.body) only, because targets add markup for
// them rather than a CSS declaration.
var WholeProps = []string{"backgroundVideo"}

// TextureNames are the textures every target draws the same way.
var TextureNames = StyleProps["texture"].Values

// textureMarks are the SVG marks of each texture on a 16×16 tile.
var textureMarks = map[string]string{
	"dots":     `<circle cx='4' cy='4' r='1.2'/><circle cx='12' cy='12' r='1.2'/>`,
	"grid":     `<path d='M0 .5H16M.5 0V16' stroke-width='1' fill='none'/>`,
	"lines":    `<path d='M0 .5H16M0 8.5H16' stroke-width='1' fill='none'/>`,
	"diagonal": `<path d='M-4 4L4 -4M0 16L16 0M12 20L20 12' stroke-width='1' fill='none'/>`,
	"cross":    `<path d='M8 5V11M5 8H11' stroke-width='1' fill='none'/>`,
}

// TextureImage is the CSS image of a texture in a tone ("dark" draws black
// marks at 12% opacity, "light" white marks at 18%), the same in every
// target. It returns "" for an unknown texture.
func TextureImage(name, tone string) string {
	return TextureImageWithOpacity(name, tone, "")
}

// TextureImageWithOpacity applies a whole percentage to the SVG marks
// only. Empty leaves the original tone opacity intact.
func TextureImageWithOpacity(name, tone, percent string) string {
	marks, ok := textureMarks[name]
	if !ok {
		return ""
	}
	ink, opacity := "%23000", ".12"
	if tone == "light" {
		ink, opacity = "%23fff", ".18"
	}
	if value, err := strconv.Atoi(percent); err == nil && value >= 0 && value <= 100 {
		opacity = strconv.FormatFloat(float64(value)/100, 'f', -1, 64)
		if value > 0 && value < 100 {
			opacity = strings.TrimPrefix(opacity, "0")
		}
	}
	g := "<g fill='" + ink + "' stroke='" + ink + "' opacity='" + opacity + "'>" + marks + "</g>"
	svg := "<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16'>" + g + "</svg>"
	return `url("data:image/svg+xml,` + strings.NewReplacer("<", "%3C", ">", "%3E").Replace(svg) + `")`
}

// ResponsiveContentProps are layout props (not in StyleProps) that may also
// take device overrides.
var ResponsiveContentProps = []string{"gap", "width", "align", "layout", "justify", "alignItems", "alignSelf"}

// ElementKeys are the elements whose defaults tokens.elements may set. A
// ":hover" suffix styles the hover state of links and buttons.
var ElementKeys = []string{
	"link", "link:hover", "button", "button:hover", "button-outline", "button-outline:hover",
	// Schema 28: buttons that look like a text link.
	"button-text", "button-text:hover",
	"heading", "h1", "h2", "h3", "h4", "h5", "h6", "site-title", "menu",
	// S6b (R18): defaults for more content elements; table-header styles
	// the header row's cells.
	"paragraph", "quote", "separator", "list", "table", "table-header",
	// S7 (R19): widgets the CMS fills, posts, breadcrumbs and pagination.
	"widget", "widget-title", "post-title", "post-title:hover", "post-meta", "breadcrumbs", "pagination",
}

// Shadows are the CSS box-shadow values every target uses for the shadow
// property, so the canvas and each CMS draw the same shadow.
var Shadows = map[string]string{
	"none":   "none",
	"small":  "0 1px 3px rgba(0,0,0,.12)",
	"medium": "0 4px 12px rgba(0,0,0,.15)",
	"large":  "0 12px 32px rgba(0,0,0,.2)",
}

// SplitProp splits "padding@tablet" into ("padding", "tablet"). A name
// without a suffix returns an empty device.
func SplitProp(name string) (base string, device Device) {
	b, d, ok := strings.Cut(name, "@")
	if !ok {
		return name, ""
	}
	return b, Device(d)
}

// KnownDevice reports whether d is a breakpoint name.
func KnownDevice(d Device) bool {
	if d == DeviceMobile {
		return true
	}
	for _, b := range Breakpoints {
		if b.Device == d {
			return true
		}
	}
	return false
}

// StyleSet is the style of one node or element at each device: Base, then
// overrides per breakpoint (only the properties that change).
type StyleSet struct {
	Base      map[string]string
	Overrides map[Device]map[string]string
}

// Styles collects a node's style properties by device. Content props
// (text, level, …) are not included.
func Styles(props map[string]string) StyleSet {
	s := StyleSet{Base: map[string]string{}, Overrides: map[Device]map[string]string{}}
	for k, v := range props {
		base, dev := SplitProp(k)
		if _, ok := StyleProps[base]; !ok || v == "" {
			continue
		}
		if dev == "" {
			s.Base[base] = v
			continue
		}
		if s.Overrides[dev] == nil {
			s.Overrides[dev] = map[string]string{}
		}
		s.Overrides[dev][base] = v
	}
	return s
}

// Empty reports whether the set has no style at all.
func (s StyleSet) Empty() bool { return len(s.Base) == 0 && len(s.Overrides) == 0 }

// SortedKeys returns m's keys in order, so targets emit stable output.
func SortedKeys(m map[string]string) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

var (
	numberRe   = regexp.MustCompile(`^[0-9](\.[0-9]+)?$`)
	percentRe  = regexp.MustCompile(`^[0-9]{1,3}$`)
	angleRe    = regexp.MustCompile(`^-?[0-9]{1,3}$`)
	boxPartRe  = regexp.MustCompile(`^(0|-?[0-9]+(\.[0-9]+)?(px|rem|em|%|vh|vw|ch))$`)
	signedLen  = regexp.MustCompile(`^(0|-?[0-9]+(\.[0-9]+)?(px|rem|em|%|vh|vw|ch))$`)
	maxBoxPart = 4
)

// checkStyle validates one style value. It returns "" when the value is
// valid, otherwise a message.
func (t Tokens) checkStyle(name string, p StyleProp, val string) string {
	switch p.Kind {
	case KindColor:
		if _, ok := t.Color(val); !ok {
			return fmt.Sprintf("unknown colour %q", val)
		}
	case KindLength:
		allowed := lenRe
		if name == "letterSpacing" {
			allowed = signedLen
		}
		if !allowed.MatchString(val) {
			return fmt.Sprintf("%s must be a CSS length, got %q", name, val)
		}
	case KindOffset:
		if val != "auto" && !signedLen.MatchString(val) {
			return fmt.Sprintf("%s must be auto or a signed CSS length", name)
		}
	case KindStack:
		if n, err := strconv.Atoi(val); val != "auto" && (err != nil || n < -9999 || n > 9999) {
			return fmt.Sprintf("%s must be auto or a whole number between -9999 and 9999", name)
		}
	case KindDeclarations:
		if _, err := ElementDeclarations(val); err != nil {
			return err.Error()
		}
	case KindSpacing:
		allowed := lenRe
		// The directional margin family allows auto and negative lengths,
		// just like the margin shorthand; padding permits neither.
		if p.Auto {
			allowed = signedLen
		}
		if !(p.Auto && val == "auto") && !t.spacingOK(val) && !allowed.MatchString(val) {
			return fmt.Sprintf("%s: %q is not a length or a spacing size", name, val)
		}
	case KindBox:
		parts := strings.Fields(val)
		if len(parts) == 0 || len(parts) > maxBoxPart {
			return fmt.Sprintf("%s takes 1 to 4 values, got %q", name, val)
		}
		for _, part := range parts {
			if (p.Auto && part == "auto") || t.spacingOK(part) {
				continue
			}
			ok := lenRe.MatchString(part)
			if name == "margin" {
				ok = boxPartRe.MatchString(part) // margins may be negative
			}
			if !ok {
				return fmt.Sprintf("%s: %q is not a length or a spacing size", name, part)
			}
		}
	case KindEnum:
		if !slices.Contains(p.Values, val) {
			return fmt.Sprintf("%q is not a valid %s", val, name)
		}
	case KindFontSize:
		if _, ok := t.Size(val); !ok && !lenRe.MatchString(val) {
			return fmt.Sprintf("fontSize must be a size token or a CSS length, got %q", val)
		}
	case KindFont:
		if _, ok := t.Font(val); !ok {
			return fmt.Sprintf("unknown font %q", val)
		}
	case KindNumber:
		if !numberRe.MatchString(val) {
			return fmt.Sprintf("%s must be a unitless number like 1.6", name)
		}
	case KindPercent:
		if n, err := strconv.Atoi(val); err != nil || !percentRe.MatchString(val) || n > 100 {
			return fmt.Sprintf("%s must be a whole percent from 0 to 100, got %q", name, val)
		}
	case KindAngle:
		if !angleRe.MatchString(val) {
			return fmt.Sprintf("%s must be whole degrees from -180 to 180, got %q", name, val)
		}
		if n, _ := strconv.Atoi(val); n < -180 || n > 180 {
			return fmt.Sprintf("%s must be whole degrees from -180 to 180, got %q", name, val)
		}
	case KindTurn:
		if n, err := strconv.Atoi(val); err != nil || !percentRe.MatchString(val) || n > 359 {
			return fmt.Sprintf("%s must be whole degrees from 0 to 359, got %q", name, val)
		}
	case KindVideo:
		if !SafeURL(val) && !strings.HasPrefix(val, "assets/") {
			return fmt.Sprintf("%s must be a safe URL or a file under assets/", name)
		}
		if strings.ContainsAny(val, `"'()\<> `) || !videoRe.MatchString(strings.ToLower(val)) {
			return fmt.Sprintf("%s must be an .mp4, .webm or .ogv file, without quotes or spaces", name)
		}
	case KindImage:
		if !SafeURL(val) && !strings.HasPrefix(val, "assets/") {
			return fmt.Sprintf("%s must be a safe URL or a file under assets/", name)
		}
		if strings.ContainsAny(val, `"'()\`) {
			return fmt.Sprintf("%s must not contain quotes, parentheses or backslashes", name)
		}
	}
	return ""
}

func (t Tokens) spacingOK(slug string) bool {
	for _, s := range t.Spacing {
		if s.Slug == slug {
			return true
		}
	}
	return false
}

// Spacer returns the spacing token with slug.
func (t Tokens) Spacer(slug string) (Size, bool) {
	for _, s := range t.Spacing {
		if s.Slug == slug {
			return s, true
		}
	}
	return Size{}, false
}

// checkStyleMap validates a map of style properties (tokens.body and each
// tokens.elements entry), with device suffixes allowed.
func (v *validator) checkStyleMap(path string, m map[string]string) {
	for _, k := range SortedKeys(m) {
		base, dev := SplitProp(k)
		p, ok := StyleProps[base]
		if !ok {
			v.add(path, "unknown style property %q", k)
			continue
		}
		if dev != "" && !KnownDevice(dev) {
			v.add(path, "unknown device %q in %q", dev, k)
			continue
		}
		if base == "advancedCss" {
			v.add(path, "advancedCss is allowed only on individual elements")
			continue
		}
		if slices.Contains(WholeProps, base) && (dev != "" || path != "tokens.body") {
			v.add(path, "%q is allowed only in tokens.body and on containers, without a device", base)
			continue
		}
		if m[k] == "" {
			continue
		}
		if ImageFrameProp(base) {
			v.add(path, "%s is allowed only on individual images", base)
			continue
		}
		if SlideshowStyleProp(base) {
			v.add(path, "%s is allowed only on individual slideshows", base)
			continue
		}
		if needsAuthoringControls(base, m[k]) && v.doc.Schema < AuthoringControlsSchemaVersion {
			v.add(path, "%s=%s requires schema %d", base, m[k], AuthoringControlsSchemaVersion)
		}
		if base == "textureOpacity" && v.doc.Schema < TextureOpacitySchemaVersion {
			v.add(path, "texture opacity requires schema %d", TextureOpacitySchemaVersion)
		}
		if msg := v.doc.Tokens.checkStyle(base, p, m[k]); msg != "" {
			v.add(path, "%s", msg)
		}
	}
}
