package wordpress

import (
	"embed"
	"io/fs"
)

// companionFS holds the Studiora companion plugin mounted into local
// WordPress previews. Exports never include or need it.
//
//go:embed all:companion/studiora
var companionFS embed.FS

// CompanionSlug is the companion plugin's folder name inside WordPress.
const CompanionSlug = "studiora"

// Companion returns the companion plugin's files, rooted at its folder.
func Companion() (fs.FS, error) { return fs.Sub(companionFS, "companion/studiora") }
