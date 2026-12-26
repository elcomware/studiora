// Package photoviewer opens a group's photos large when a visitor clicks one,
// and lets the visitor walk through the others. The choice travels as class
// names, which every target and its editor keep, and the script makes the
// photos clickable, so without it they stay the pictures they are.
package photoviewer

import (
	_ "embed"
	"strings"

	"studiora/internal/domain/design"
)

const Script = "studiora-photo-viewer.js"

//go:embed studiora-photo-viewer.js
var JS string

//go:embed studiora-photo-viewer.css
var CSS string

const group = "studiora-viewer"

// Class marks a group whose photos open, with the look and extras, or is "".
func Class(n design.Node) string {
	look := n.PhotoViewer()
	if look == "" {
		return ""
	}
	classes := []string{group, group + "-" + look}
	if n.Prop("viewerSign") == "true" {
		classes = append(classes, group+"-sign")
	}
	if n.Prop("viewerOriginal") == "true" {
		classes = append(classes, group+"-original")
	}
	return strings.Join(classes, " ")
}
