package stylecss

import "strings"

// Classes shared by both targets for a Mega panel laid out in columns.
const (
	MegaSections    = "studiora-mega-sections" // the item that owns the panel
	MegaIntro       = "studiora-mega-intro"
	MegaGroup       = "studiora-mega-group"
	MegaUntitled    = "is-untitled" // a group whose name only assistive tech reads
	MegaFeature     = "studiora-mega-feature"
	MegaDim         = "studiora-mega-dim"
	MenuDescribed   = "studiora-menu-described"
	megaScrimColour = "rgb(0 0 0 / .35)"
)

// MegaSectionItems are the list items that lay a panel out. They are not menu
// items of their own, so they never take the active mark.
const MegaSectionItems = "." + MegaIntro + ", ." + MegaIntro + " *, ." + MegaGroup + ", ." + MegaFeature

// MegaSelectors name one target's markup inside a menu.
type MegaSelectors struct {
	Bar         string // a panel of the menu row, not of its phone dialog
	Panel       string // any panel with sections
	List        string // the links under an introduction or a group
	Content     string // an item's own link or name
	Title       string // the words of Content without its description
	Description string
}

// MenuDescriptionCSS puts a link's description on its own line. An inline
// block keeps the active item's underline off the description.
func MenuDescriptionCSS(s MegaSelectors) string {
	// Repeated to outrank the flex links of WordPress submenus.
	item := ":root " + strings.Repeat("."+MenuDescribed, 5)
	return item + " > " + s.Content + " { display: block; }\n" +
		item + " > " + s.Content + " > " + s.Description +
		" { display: inline-block; inline-size: 100%; margin-block-start: .15em; font-size: .875em; font-weight: 400; line-height: 1.4; opacity: .8; }\n"
}

// MegaSectionsCSS lays an introduction, link groups and a captioned image out
// as columns that wrap on narrow screens. Each target decides when the panel
// shows as a grid.
func MegaSectionsCSS(s MegaSelectors) string {
	section := func(name string) string { return s.Panel + " > ." + name }
	both := ":is(." + MegaIntro + ", ." + MegaGroup + ")"
	var b strings.Builder
	b.WriteString(s.Panel + " { grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); align-items: start; gap: 1.5rem; }\n")
	b.WriteString(s.Panel + " > " + both + " { display: block; min-inline-size: 0; }\n")
	b.WriteString(s.Panel + " > " + both + " > " + s.List + " { display: flex; flex-direction: column; flex-wrap: nowrap; align-items: stretch; gap: .75rem; padding: .75rem 0 0; }\n")
	b.WriteString(section(MegaIntro) + " > " + s.Content + " " + s.Title + " { font-size: 1.35em; font-weight: 700; line-height: 1.2; }\n")
	b.WriteString(section(MegaGroup) + " > " + s.Content + " { display: block; font-size: .875em; font-weight: 700; }\n")
	b.WriteString(section(MegaGroup+"."+MegaUntitled) + " > " + s.Content + " { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }\n")
	b.WriteString(section(MegaGroup+"."+MegaUntitled) + " > " + s.List + " { padding-block-start: 0; }\n")
	b.WriteString(section(MegaIntro) + " > " + s.List + " > * > " + s.Content + " { font-weight: 700; text-decoration: underline; text-underline-offset: .2em; }\n")
	b.WriteString(section(MegaFeature) + " > " + s.Content + " { display: block; }\n")
	return b.String()
}

// MegaDimCSS shades the page beside and below an open panel, not the header
// above it. The shade is a shadow, so it never blocks a click.
func MegaDimCSS(s MegaSelectors) string {
	return ":root ." + MegaDim + " " + s.Bar + " { box-shadow: 0 0 0 200vmax " + megaScrimColour + "; clip-path: inset(0 -200vmax -200vmax); }\n"
}
