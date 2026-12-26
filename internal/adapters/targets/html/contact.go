package html

import (
	"strings"

	"studiora/internal/domain/design"
)

// FormDeliveryNote says what a form does without a server to send its answers.
const FormDeliveryNote = "Sending opens the visitor's own email app with the answers in a message to the form's email address, which anyone can read in the page."

func contactIssues(d *design.Document) []design.Issue {
	var out []design.Issue
	visit := func(root string, nodes []design.Node) {
		walkNodes(root, nodes, func(owner string, node design.Node) {
			if node.Type == design.NodeForm {
				message := FormDeliveryNote
				if node.Prop("formEmail") == "" {
					message = "This form has no email address for static sites, so the exported page shows a note instead of the form."
				}
				out = append(out, design.Issue{Path: owner, Code: "form-static-email", Disposition: "fallback", Message: message})
			}
			if node.Type == design.NodeContactForm {
				out = append(out, design.Issue{
					Path: owner, Message: "Static HTML cannot provide contact form delivery. The exported page shows an unavailable message instead.",
				})
			}
		})
	}
	for _, p := range d.Pages {
		if p.Status == design.PagePublished {
			visit("page:"+p.ID, p.Nodes)
		}
	}
	for _, t := range d.Templates {
		visit("template:"+t.ID, t.Nodes)
	}
	for _, p := range d.Parts {
		visit("part:"+p.ID, p.Nodes)
	}
	return out
}

func (r *renderer) contact(n design.Node, attrs, style string) {
	r.w("<div%s%s>", classAttr("studiora-contact", style), attrs)
	if r.src.Preview {
		r.w("<p>Preview only. Contact delivery can be set up in WordPress.</p>")
		// No form or endpoint in the preview: this is only an illustration
		// of the accessible fields that will be shown on a configured site.
		label := func(key, fallback string) string {
			if value := strings.TrimSpace(n.Prop(key)); value != "" {
				return esc(value)
			}
			return esc(fallback)
		}
		r.w(`<fieldset disabled><legend>Contact form</legend>
<label>%s <input type="text" autocomplete="name" required></label>
<label>%s <input type="email" autocomplete="email" required></label>
<label>%s <textarea rows="5" required></textarea></label>
<button type="button">%s</button>
</fieldset>`, label("nameLabel", "Name"), label("emailLabel", "Email"), label("messageLabel", "Message"), label("submitLabel", "Send"))
	} else if r.host != nil {
		r.b.WriteString(r.host.Contact(n))
	} else {
		r.w("<p>This form cannot send messages on this site.</p>")
	}
	if p, ok := r.doc.Page(n.Prop("privacyPage")); ok && r.included(p) {
		r.w(`<p><a href="%s">Privacy policy</a></p>`, esc(r.pageHref(p.ID)))
	}
	r.w("</div>")
}
