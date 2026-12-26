package wordpress

import (
	_ "embed"
	"fmt"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
)

const contactPluginRoot = "studiora-contact"

//go:embed contact/studiora-contact.php
var contactPlugin []byte

//go:embed contact/forms.php
var formsPlugin []byte

//go:embed contact/contact.css
var contactCSS []byte

//go:embed contact/readme.txt
var contactReadme []byte

func contactBundle() export.Bundle {
	return export.Bundle{
		Kind: export.KindPlugin, Root: contactPluginRoot, Name: contactPluginRoot,
		Version: HeaderValue(contactPlugin, "Version"),
		Files: map[string][]byte{
			contactPluginRoot + "/studiora-contact.php": contactPlugin,
			contactPluginRoot + "/forms.php":            formsPlugin,
			contactPluginRoot + "/contact.css":          contactCSS,
			contactPluginRoot + "/readme.txt":           contactReadme,
		},
	}
}

// contact writes a stock core HTML block. Without the optional plugin the
// exported content still shows an honest fallback, even under another theme.
func (w *blockWriter) contact(n design.Node) {
	class := join("studiora-contact", classed(n, map[string]any{}))
	id := blockAnchor(n.Prop("anchor"), map[string]any{})
	w.open("html", nil)
	if w.live {
		w.raw(fmt.Sprintf(`<div class="%s"%s><p>Preview only. Contact delivery can be set up in WordPress.</p></div>`, esc(class), id))
		w.close("html")
		return
	}
	privacy := ""
	if p, ok := w.doc.Page(n.Prop("privacyPage")); ok && p.Status == design.PagePublished {
		privacy = p.Slug
	}
	w.raw(fmt.Sprintf(`<div class="%s"%s data-studiora-contact="1" data-name-label="%s" data-email-label="%s" data-message-label="%s" data-submit-label="%s" data-privacy-slug="%s"><p>This form is not set up to receive messages yet.</p></div>`,
		esc(class), id, esc(n.Prop("nameLabel")), esc(n.Prop("emailLabel")), esc(n.Prop("messageLabel")), esc(n.Prop("submitLabel")), esc(privacy)))
	w.close("html")
}
