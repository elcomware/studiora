// Package visitorlist holds the shared published runtime for opted-in native lists.
package visitorlist

import _ "embed"

const (
	Script = "studiora-visitor-list.js"
	Style  = "studiora-visitor-list.css"
)

//go:embed studiora-visitor-list.js
var JS string

//go:embed studiora-visitor-list.css
var CSS string
