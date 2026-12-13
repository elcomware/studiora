package design

import (
	"slices"
	"strings"
)

// Icons are the glyphs an icon node can show (batch S3): simple 24×24
// stroke drawings made for Studiora. Each value is the inner SVG markup;
// IconSVG wraps it so every target draws the same mark. They are trusted
// constants, never user input.
var Icons = map[string]string{
	"arrow-right": `<path d="M5 12h14M13 6l6 6-6 6"/>`,
	"arrow-left":  `<path d="M19 12H5M11 6l-6 6 6 6"/>`,
	"calendar":    `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>`,
	"cart":        `<path d="M3 4h2l2.4 11h10.2L20 8H6.5"/><circle cx="9.5" cy="19" r="1.5"/><circle cx="16.5" cy="19" r="1.5"/>`,
	"chat":        `<path d="M4 5h16v11H9l-5 4z"/>`,
	"check":       `<path d="M4 12.5l5 5L20 6.5"/>`,
	"clock":       `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>`,
	"globe":       `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/>`,
	"heart":       `<path d="M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0112 7.2 4.5 4.5 0 0119.5 10c0 5.4-7.5 10-7.5 10z"/>`,
	"home":        `<path d="M3 11l9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5"/>`,
	"info":        `<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>`,
	"leaf":        `<path d="M5 19C5 10 10 5 20 4c-1 10-6 15-15 15zM5 19l7-7"/>`,
	"mail":        `<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>`,
	"map-pin":     `<path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>`,
	"phone":       `<path d="M5 3h4l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z"/>`,
	"search":      `<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>`,
	"star":        `<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>`,
	"user":        `<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>`,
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
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ` +
		a11y + `>` + body + `</svg>`
}

func escapeAttr(s string) string {
	return strings.NewReplacer(`&`, "&amp;", `"`, "&quot;", `<`, "&lt;", `>`, "&gt;").Replace(s)
}
