// Package backdrop holds what every target shares for a group's chosen
// background: the markup of its layer, its CSS, and the small script that
// moves the slides and gives visitors a play and pause button. It knows no CMS.
package backdrop

import (
	_ "embed"
	"fmt"
	"html"
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

const Script = "studiora-background.js"

//go:embed studiora-background.js
var JS string

// CSS styles the layer and the button; stylecss writes each group's own rules.
//
//go:embed studiora-background.css
var CSS string

// HostClasses are the classes of a group with a chosen background.
func HostClasses(mode string) string {
	if mode == design.BackgroundColours {
		return stylecss.BackgroundVideoHost + " " + stylecss.ColoursHost
	}
	return stylecss.BackgroundVideoHost
}

// Markup is the decorative layer, with file addresses already resolved.
func Markup(c design.BackgroundChoice) string {
	var b strings.Builder
	fmt.Fprintf(&b, `<div class="%s is-%s" data-seconds="%d" data-button="%s" aria-hidden="true">`,
		stylecss.BackgroundMedia, html.EscapeString(c.Mode), c.Seconds, html.EscapeString(c.Button))
	if c.Mode == design.BackgroundColours {
		b.WriteString(`<span class="` + stylecss.BackgroundFlow + `"></span>`)
	} else {
		b.WriteString(`<span class="` + stylecss.BackgroundPicture + ` is-current"></span>`)
	}
	if c.Mode == design.BackgroundSlideshow {
		for _, slide := range c.Slides {
			fmt.Fprintf(&b, `<span class="%s" data-image="%s"></span>`, stylecss.BackgroundPicture, html.EscapeString(slide))
		}
	}
	if c.Mode == design.BackgroundVideo && c.Video != "" {
		b.WriteString(stylecss.BackgroundVideoMarkup(c.Video))
	}
	b.WriteString("</div>")
	return b.String()
}

// CanvasButton shows where the button goes on the canvas, which runs no script.
func CanvasButton(c design.BackgroundChoice, language string) string {
	class := stylecss.BackgroundButton
	if c.Button != "" {
		class += " is-" + c.Button
	}
	word := "Pause"
	switch language, _, _ = strings.Cut(strings.ToLower(language), "-"); language {
	case "pt", "es":
		word = "Pausar"
	case "ar":
		word = "إيقاف"
	}
	return `<button type="button" class="` + html.EscapeString(class) + `" tabindex="-1" aria-hidden="true"><span>` + word + `</span></button>`
}
