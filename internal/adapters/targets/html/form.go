package html

import (
	"fmt"
	"strings"

	"studiora/internal/adapters/targets/form"
	"studiora/internal/domain/design"
)

// fieldInputs are the native controls a visitor answers with, whose keyboard
// and checks the browser provides.
var fieldInputs = map[string]string{
	"":                 `<input type="text" maxlength="300"`,
	design.FieldEmail:  `<input type="email" maxlength="254" autocomplete="email"`,
	design.FieldPhone:  `<input type="tel" maxlength="40" autocomplete="tel"`,
	design.FieldNumber: `<input type="number" step="any"`,
	design.FieldDate:   `<input type="date"`,
	design.FieldAgree:  `<input type="checkbox"`,
}

// form writes the answers' way out: a static page can only hand them to the
// visitor's email app. The canvas draws the form and sends nothing.
func (r *renderer) form(np string, n design.Node, m, sc string) {
	words := form.WordsIn(r.doc.PageLanguage(r.pageCur))
	email := n.Prop("formEmail")
	if !r.src.Preview && email == "" {
		r.w("<div%s%s><p class=\"%s\">%s</p></div>", classAttr(form.Classes(n), sc), m, form.Note, esc(words.Closed))
		return
	}
	r.w("<div%s%s>", classAttr(form.Classes(n), form.Ready, sc), m)
	if r.src.Preview {
		r.w("<div class=\"%s\">\n", form.Body)
		r.nodes(np, n.Children)
		r.w("<div class=\"buttons\"><span class=\"button is-fill\"><span%s>%s</span></span></div>\n</div></div>", r.writable("text"), esc(n.Prop("text")))
		return
	}
	r.hasForm = true
	subject := n.Prop("formName")
	if subject == "" {
		subject = r.siteName()
	}
	r.w("<form class=\"%s\" action=\"mailto:%s\" method=\"post\" enctype=\"text/plain\" data-subject=\"%s\">\n", form.Body, esc(email), esc(subject))
	r.nodes(np, n.Children)
	r.w("<div class=\"buttons\"><button type=\"submit\" class=\"button is-fill\">%s</button></div>\n<p class=\"%s\">%s</p>\n</form></div>",
		esc(n.Prop("text")), form.Note, esc(words.Mail))
}

func (r *renderer) formField(n design.Node, m, sc string) {
	r.fields++
	id := fmt.Sprintf("studiora-field-%d", r.fields)
	label := fmt.Sprintf(`<label class="%s" for="%s">%s</label>`, form.Label, id, esc(n.Prop("text")))
	attrs := fmt.Sprintf(` id="%s" name="%s"%s`, id, esc(n.Prop("text")), flag("required", n.Prop("fieldRequired") == "true"))
	help := n.Prop("fieldHelp")
	if r.src.Preview {
		label = fmt.Sprintf(`<div class="%s"%s>%s</div>`, form.Label, r.writable("text"), esc(n.Prop("text")))
		attrs = ` tabindex="-1" aria-hidden="true" style="pointer-events:none"`
	} else if help != "" {
		attrs += fmt.Sprintf(` aria-describedby="%s-help"`, id)
	}
	kind := n.Prop("fieldType")
	input := fieldInputs[kind] + attrs + ">"
	if kind == design.FieldLong {
		input = `<textarea rows="5" maxlength="1500"` + attrs + "></textarea>"
	}
	parts := []string{label, input}
	if kind == design.FieldAgree {
		parts = []string{input, label}
	}
	if help != "" {
		parts = append(parts, fmt.Sprintf(`<p class="%s" id="%s-help"%s>%s</p>`, form.Help, id, r.writable("fieldHelp"), esc(help)))
	}
	r.w("<div%s%s>%s</div>", classAttr(form.FieldClasses(n), sc), m, strings.Join(parts, ""))
}
