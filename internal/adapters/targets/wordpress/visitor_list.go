package wordpress

import (
	_ "embed"
	"encoding/hex"
	"strconv"
	"strings"

	"studiora/internal/domain/design"
)

//go:embed studiora-visitor-native.js
var visitorNativeBridge []byte

//go:embed studiora-visitor-list.php
var visitorListHook []byte

const visitorPrefix = "studiora-vlist-"

func nativeVisitorListClass(options design.VisitorListOptions) string {
	if options.Anchor == "" || !(options.Search || options.Categories || options.Initials || options.Batch > 0) {
		return ""
	}
	classes := []string{visitorPrefix + "native"}
	if options.Search {
		classes = append(classes, visitorPrefix+"search")
	}
	if options.Categories {
		classes = append(classes, visitorPrefix+"category")
	}
	if options.Initials {
		classes = append(classes, visitorPrefix+"initial")
	}
	if options.Batch > 0 {
		classes = append(classes, visitorPrefix+"batch-"+strconv.Itoa(options.Batch))
	}
	return strings.Join(classes, " ")
}

func nativeVisitorItemClass(category design.VisitorListCategory) string {
	if category.Key == "" || category.Label == "" {
		return ""
	}
	// Encode the author-visible UTF-8 label as a single class token. Native
	// List Item save/reopen preserves these tokens, unlike arbitrary attributes.
	return visitorPrefix + "key-" + category.Key + " " + visitorPrefix + "label-" + hex.EncodeToString([]byte(category.Label))
}
