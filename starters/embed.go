// Package starters embeds what new projects begin from:
//
//   - designs/<id>.json: CMS-neutral design starters for site and theme
//     projects. They work with every target. designs/<id>/assets/ holds
//     the files their design refers to as assets/<name>, and
//     designs/<id>/starter.json is what the catalogue shows. Its picture
//     is frontend/src/screens/starter-covers/<id>.webp (640x360) and
//     large/<id>.webp (1280x720), and views/<id>-1.webp and up are
//     pictures of its other pages (1280x720). Nothing else lists the
//     starters.
//   - plugins/<target>/<id>/: plugin starters. Plugins are code written
//     against one CMS, so each belongs to its target.
//
// It holds no logic; internal/adapters/starters is the catalogue.
package starters

import "embed"

// Designs holds designs/<id>.json, designs/<id>/starter.json,
// designs/<id>/assets/ and designs/<id>/downloads/.
//
//go:embed designs
var Designs embed.FS

// Plugins holds plugins/<target>/<id>/.
//
//go:embed all:plugins
var Plugins embed.FS
