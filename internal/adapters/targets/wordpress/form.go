package wordpress

import (
	"studiora/internal/adapters/targets/form"
	"studiora/internal/domain/design"
)

const formEditingNote = "The form's questions, help and button are editable native Paragraphs. Answers are emailed through the website once the Studiora Contact plugin is installed and delivery is on; until then visitors see a short note instead."

// form keeps every word an editable Paragraph in a Group. The optional
// Studiora Contact plugin draws the controls and delivers the answers; without
// it the theme shows only the note.
func (w *blockWriter) form(n design.Node) {
	class := join(form.Classes(n), classedName(n))
	attrs := map[string]any{"className": class, "layout": map[string]any{"type": "default"}}
	if name := n.Prop("formName"); name != "" {
		attrs["metadata"] = map[string]any{"name": name}
	}
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("group", attrs)
	w.raw(`<div class="wp-block-group ` + class + `"` + id + `>`)
	note := form.WordsIn(w.language).Closed
	if w.live {
		note = "Preview only. Form delivery can be set up in WordPress."
	}
	w.formText(form.Note, "Shown until delivery is on", note)
	w.nodes(n.Children)
	w.formText(form.Submit, "Send button", n.Prop("text"))
	w.formText(form.Thanks, "Shown after sending", n.Prop("formThanks"))
	w.raw(`</div>`)
	w.close("group")
}

func (w *blockWriter) formField(n design.Node) {
	w.plainGroup(join(form.FieldClasses(n), classedName(n)), n.Prop("anchor"), func() {
		w.formText(form.Label, "", n.Prop("text"))
		w.formText(form.Help, "", n.Prop("fieldHelp"))
	})
}

// formText names a paragraph in WordPress's List View when its words alone
// would not say what they are for.
func (w *blockWriter) formText(class, name, text string) {
	if text == "" {
		return
	}
	attrs := map[string]any{"className": class}
	if name != "" {
		attrs["metadata"] = map[string]any{"name": name}
	}
	w.open("paragraph", attrs)
	w.raw(`<p class="` + class + `">` + esc(text) + `</p>`)
	w.close("paragraph")
}
