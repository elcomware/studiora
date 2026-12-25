package wordpress

// What Appearance → Themes shows about an exported theme: its details and
// its picture.

import (
	"bytes"
	"fmt"
	"image/jpeg"
	"strings"

	"studiora/internal/adapters/targets/themepicture"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

// drawnPreviewFile is the picture drawn from the design. WordPress looks for
// screenshot.png first, so a picture the user sets keeps that name.
const drawnPreviewFile = "screenshot.jpg"

func headerText(s string) string {
	return strings.Join(strings.Fields(strings.ReplaceAll(s, "*/", "")), " ")
}

func themeAuthor(src ports.Source) string {
	if author := headerText(src.Design.Meta.Author); author != "" {
		return author
	}
	return "Studiora"
}

// themeDescription is the site's own line, then what the theme holds.
func themeDescription(src ports.Source) string {
	d := src.Design
	about := headerText(d.Meta.Description)
	if about != "" && !strings.ContainsAny(about[len(about)-1:], ".!?") {
		about += "."
	}
	layouts, colours := len(d.Templates), len(d.Tokens.Colors)
	facts := fmt.Sprintf("A block theme designed in Studiora for %s, with %s, %s and a header and footer you can edit in the Site Editor.",
		headerText(src.SiteTitle()), count(layouts, "page layout"), count(colours, "site colour"))
	return strings.TrimSpace(about + " " + facts)
}

func count(n int, what string) string {
	if n == 1 {
		return "one " + what
	}
	return fmt.Sprintf("%d %ss", n, what)
}

// themeTags lists only tags from WordPress's own list that are true here.
func themeTags(d *design.Document) string {
	tags := []string{"full-site-editing", "block-styles", "custom-colors", "custom-menu", "editor-style", "wide-blocks"}
	rtl := d.Site != nil && d.Site.Direction == "rtl"
	if d.Site != nil {
		for _, l := range d.Site.Locales {
			rtl = rtl || l.Direction == "rtl"
		}
	}
	if rtl {
		tags = append(tags, "rtl-language-support")
	}
	if d.Any(func(n design.Node) bool { return n.Type == design.NodePostImage }) {
		tags = append(tags, "featured-images")
	}
	return strings.Join(tags, ", ")
}

// styleCSS is the header WordPress reads. "Update URI: false" keeps an
// unrelated wordpress.org theme with the same folder name from being offered
// as an update that would replace this one.
func styleCSS(src ports.Source) string {
	return fmt.Sprintf(`/*
Theme Name: %s
Author: %s
Description: %s
Version: %s
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 7.4
License: GNU General Public License v2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html
Text Domain: %s
Tags: %s
Update URI: false
*/
`, headerText(src.Name), themeAuthor(src), themeDescription(src), headerText(themeVersion(src)), src.Slug, themeTags(src.Design))
}

func themeReadme(src ports.Source) string {
	name, version := headerText(src.Name), headerText(themeVersion(src))
	return fmt.Sprintf(`=== %s ===
Tags: %s
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: %s
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

%s

== Installation ==

1. In WordPress, open Appearance, Themes, Add New Theme, Upload Theme.
2. Choose this theme's zip, install it and activate it.
3. Import the site content that came with it, if you exported a website.

The theme needs no plugin. Change its header, footer, page layouts and colours in Appearance, Editor.

== Changelog ==

= %s =
* Exported from Studiora.
`, name, themeTags(src.Design), version, themeDescription(src), version)
}

// CompileMediaNames is the picture the drawn preview shows.
func (Target) CompileMediaNames(src ports.Source) []string {
	if src.Design == nil || hasOwnPreview(src) {
		return nil
	}
	if name := themepicture.PictureName(src.Design); name != "" {
		return []string{name}
	}
	return nil
}

func hasOwnPreview(src ports.Source) bool {
	return src.Design.Site != nil && src.Design.Site.Thumbnail != ""
}

// shipPreviewPicture adds the user's own picture, or one drawn from the design.
func shipPreviewPicture(put func(string, []byte), src ports.Source) error {
	if hasOwnPreview(src) {
		if own, _ := screenshot(src.Design.Site.Thumbnail, src.Assets); own != nil {
			put(screenshotFile, own)
			return nil
		}
	}
	img, err := themepicture.Draw(src.Design, src.SiteTitle(), src.Assets[themepicture.PictureName(src.Design)])
	if err != nil {
		return fmt.Errorf("draw the theme picture: %w", err)
	}
	var out bytes.Buffer
	if err := jpeg.Encode(&out, img, &jpeg.Options{Quality: 86}); err != nil {
		return err
	}
	put(drawnPreviewFile, out.Bytes())
	return nil
}
