package design

import (
	_ "embed"
	"encoding/json"
	"regexp"
	"slices"
	"strings"
)

// iconGlyphs is the same checked-in SVG data the visual inspector reads.
// Only trusted glyph bodies from this catalogue are emitted by IconSVG.
//
//go:embed icons.json
var iconGlyphs []byte

// Icons are the built-in glyphs available to an icon node.
var Icons = loadIcons(iconGlyphs)

func loadIcons(raw []byte) map[string]string {
	var glyphs map[string]string
	if err := json.Unmarshal(raw, &glyphs); err != nil {
		panic("invalid built-in icon catalogue: " + err.Error())
	}
	return glyphs
}

var localIconRef = regexp.MustCompile(`^assets/icon-[a-z0-9][a-z0-9._-]*[.]svg$`)

// LocalIcon recognises the reserved project asset namespace for imported icons.
func LocalIcon(name string) bool { return localIconRef.MatchString(name) }

// firstIcons shipped before schema 28; older builds reject any other name.
var firstIcons = []string{
	"arrow-left", "arrow-right", "calendar", "cart", "chat", "check", "clock", "globe", "heart", "home", "info",
	"leaf", "mail", "map-pin", "phone", "search", "shape-circle", "shape-diamond", "shape-flag", "shape-wave", "star", "user",
}

// newIcon reports a built-in icon that needs schema 28.
func newIcon(name string) bool {
	_, builtIn := Icons[name]
	return builtIn && !slices.Contains(firstIcons, name)
}

// IconNames lists the icons in order, for pickers and validation messages.
func IconNames() []string {
	names := make([]string, 0, len(Icons))
	for n := range Icons {
		names = append(names, n)
	}
	slices.Sort(names)
	return names
}

// IconSVG returns a complete inline SVG for an icon. label "" marks it
// decorative (hidden from assistive technology); otherwise it is the
// accessible name. The colour follows the text colour.
func IconSVG(name, label string) string {
	body, ok := Icons[name]
	if !ok {
		return ""
	}
	a11y := `aria-hidden="true" focusable="false"`
	if label != "" {
		a11y = `role="img" aria-label="` + escapeAttr(label) + `"`
	}
	class := ""
	if DirectionalIcon(name) {
		class = `class="studiora-directional" `
	}
	return `<svg ` + class + `xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ` +
		a11y + `>` + body + `</svg>`
}

func escapeAttr(s string) string {
	return strings.NewReplacer(`&`, "&amp;", `"`, "&quot;", `<`, "&lt;", `>`, "&gt;").Replace(s)
}
