package design

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// ListItemDetails leaves a list item's existing title and nested children
// unchanged. These values are plain content, not arbitrary nested blocks.
type ListItemDetails struct {
	Summary, Badge    string
	Image, Alt        string
	ActionLabel, Link string
}

// ListItemDetails returns the separately authored details and whether any
// were supplied. Their complete validation belongs to Document.Validate.
func (n Node) ListItemDetails() (ListItemDetails, bool) {
	if n.Type != NodeListItem {
		return ListItemDetails{}, false
	}
	d := ListItemDetails{
		Summary: n.Prop("richItemSummary"), Badge: n.Prop("richItemBadge"),
		Image: n.Prop("richItemImage"), Alt: n.Prop("richItemAlt"),
		ActionLabel: n.Prop("richItemAction"), Link: n.Prop("richItemURL"),
	}
	return d, d != (ListItemDetails{})
}

func (v *validator) listItemDetails(path string, d ListItemDetails) {
	if v.doc.Schema < RichListItemSchemaVersion {
		v.add(path, "rich list item requires schema %d", RichListItemSchemaVersion)
	}
	for _, field := range []struct {
		name, value string
		max         int
		multiline   bool
	}{
		{"summary", d.Summary, 400, true},
		{"badge", d.Badge, 48, false},
		{"alt text", d.Alt, 180, false},
		{"action label", d.ActionLabel, 80, false},
	} {
		if field.value != "" && !validListDetailText(field.value, field.max, field.multiline) {
			v.add(path, "rich item %s needs plain text of at most %d characters", field.name, field.max)
		}
	}
	if (d.Image == "") != (d.Alt == "") {
		v.add(path, "rich item image and alt text must be provided together")
	}
	if d.Image != "" && (len(d.Image) > 160 || !MenuPanelImage(d.Image)) {
		v.add(path, "rich item image must be a named local raster asset")
	}
	if (d.ActionLabel == "") != (d.Link == "") {
		v.add(path, "rich item action label and destination must be provided together")
	}
	if d.Link != "" && (!validListDetailText(d.Link, 2048, false) || strings.Contains(d.Link, "\\") || !SafeURL(d.Link)) {
		v.add(path, "rich item needs a safe action destination")
	}
}

func validListDetailText(s string, maxRunes int, multiline bool) bool {
	if !utf8.ValidString(s) || strings.TrimSpace(s) != s || utf8.RuneCountInString(s) > maxRunes {
		return false
	}
	for _, r := range s {
		if unicode.IsControl(r) && (!multiline || r != '\n') {
			return false
		}
	}
	return true
}

// UsesRichListItems lets adapters omit these rules from ordinary projects.
func (d Document) UsesRichListItems() bool {
	return d.Schema >= RichListItemSchemaVersion && d.anyDesignNode(func(n Node) bool {
		_, ok := n.ListItemDetails()
		return ok
	}, false)
}
