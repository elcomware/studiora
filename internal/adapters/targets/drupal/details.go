package drupal

// What Appearance and Extend show about an exported theme and its module.

import (
	"bytes"
	"fmt"
	"image/jpeg"
	"path"
	"strings"

	"studiora/internal/adapters/targets/themepicture"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/ports"
)

const (
	// drawnPictureFile is the picture drawn from the design.
	drawnPictureFile = "screenshot.jpg"
	coreRequirement  = "^11.4 || ^12"
	license          = "GPL-2.0-or-later"

	themeInstall = `1. Put this folder into Drupal's themes folder.
2. For a whole website, put its content module into the modules folder and
   install it under Extend. It switches this theme on.
3. For the theme alone, open Appearance and choose "Install and set as default".`
	contentInstall = `1. Put this folder into Drupal's modules folder, and the website's theme into
   its themes folder.
2. Open Extend, tick this module and install it. It switches the theme on and
   brings in the pages, menus and files.

To bring in a newer export, replace both folders and choose Configuration,
System, then the website's name.`
)

// oneLine keeps a text the user wrote on one line of a list.
func oneLine(s string) string { return strings.Join(strings.Fields(s), " ") }

func (b builder) author() string {
	if author := oneLine(b.doc.Meta.Author); author != "" {
		return author
	}
	return "Studiora"
}

// described ends with the author, because Drupal has no other place for one.
func (b builder) described(facts string) string {
	about := oneLine(b.doc.Meta.Description)
	if about != "" && !strings.ContainsAny(about[len(about)-1:], ".!?") {
		about += "."
	}
	return strings.TrimSpace(about + " " + facts + " By " + strings.TrimSuffix(b.author(), ".") + ".")
}

func (b builder) themeDescription() string {
	layouts := "one page layout"
	if n := len(b.doc.Templates); n != 1 {
		layouts = fmt.Sprintf("%d page layouts", n)
	}
	return b.described(fmt.Sprintf("A theme designed in Studiora for %s, with %s.", oneLine(b.name()), layouts))
}

func (b builder) contentDescription() string {
	return b.described(fmt.Sprintf("Switch on to bring in the pages, menus and files of %s and use its theme.", oneLine(b.name())))
}

// ownPicture is the theme picture the user chose, or "".
func ownPicture(src ports.Source) string {
	if src.Design == nil || src.Design.Site == nil {
		return ""
	}
	name, ok := strings.CutPrefix(src.Design.Site.Thumbnail, design.AssetPrefix)
	if !ok {
		return ""
	}
	if _, has := src.AssetSize(name); !has {
		return ""
	}
	return name
}

// CompileMediaNames is the picture the drawn preview shows.
func (Target) CompileMediaNames(src ports.Source) []string {
	if src.Design == nil || ownPicture(src) != "" {
		return nil
	}
	if name := themepicture.PictureName(src.Design); name != "" {
		return []string{name}
	}
	return nil
}

// picture names the theme's picture, below its folder, and draws one from the
// design when the user chose none.
func (b builder) picture(bundle *export.Bundle) (string, error) {
	if own := ownPicture(b.src); own != "" {
		return design.AssetPrefix + own, nil
	}
	img, err := themepicture.Draw(b.doc, b.name(), b.src.Assets[themepicture.PictureName(b.doc)])
	if err != nil {
		return "", fmt.Errorf("draw the theme picture: %w", err)
	}
	var out bytes.Buffer
	if err := jpeg.Encode(&out, img, &jpeg.Options{Quality: 86}); err != nil {
		return "", err
	}
	bundle.Files[path.Join(bundle.Root, drawnPictureFile)] = out.Bytes()
	return drawnPictureFile, nil
}

// papers adds what a developer expects beside the code: composer.json, which
// has the place for an author that Drupal's own lists lack, and a README.
func (b builder) papers(bundle *export.Bundle, kind, title, description, install string) error {
	type person struct {
		Name string `json:"name"`
	}
	raw, err := marshal(struct {
		Name        string            `json:"name"`
		Type        string            `json:"type"`
		Description string            `json:"description"`
		License     string            `json:"license"`
		Authors     []person          `json:"authors"`
		Require     map[string]string `json:"require"`
	}{"studiora/" + bundle.Root, "drupal-custom-" + kind, description, license, []person{{b.author()}},
		map[string]string{"drupal/core": coreRequirement}})
	if err != nil {
		return err
	}
	bundle.Files[path.Join(bundle.Root, "composer.json")] = raw
	bundle.Files[path.Join(bundle.Root, "README.md")] = fmt.Appendf(nil, `# %s

%s

- Version: %s
- Author: %s
- Needs: Drupal 11.4 or newer, or Drupal 12
- License: %s

## Install

%s
`, title, description, b.version(), b.author(), license, install)
	return nil
}
