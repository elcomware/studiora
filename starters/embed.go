// Package starters embeds what new projects begin from:
//
//   - designs/<id>.json: CMS-neutral design starters for site and theme
//     projects. They work with every target.
//   - plugins/<target>/<id>/: plugin starters. Plugins are code written
//     against one CMS, so each belongs to its target.
//
// It holds no logic; internal/adapters/starters is the catalogue.
package starters

import "embed"

// Designs holds designs/<id>.json.
//
//go:embed designs/*.json
var Designs embed.FS

// Plugins holds plugins/<target>/<id>/.
//
//go:embed all:plugins
var Plugins embed.FS
