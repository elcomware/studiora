// Package form holds what every target shares for the form node: the classes
// that carry its fields, its CSS, its fixed words, and the script that puts
// the answers of a static page in an email.
package form

import (
	_ "embed"
	"strings"

	"studiora/internal/domain/design"
)

const Script = "studiora-form.js"

//go:embed studiora-form.js
var JS string

//go:embed studiora-form.css
var css string

const (
	formClass  = "studiora-form"
	fieldClass = "studiora-field"
	Ready      = "is-ready" // the form can send
	Body       = "studiora-form-body"
	Label      = "studiora-field-label"
	Help       = "studiora-field-help"
	Submit     = "studiora-form-submit"
	Thanks     = "studiora-form-thanks"
	Note       = "studiora-form-note"
)

// Classes are the option classes of a form node.
func Classes(n design.Node) string {
	if style := n.Prop("formStyle"); style != "" {
		return formClass + " is-form-" + style
	}
	return formClass
}

// FieldClasses are the classes of a form-field node.
func FieldClasses(n design.Node) string {
	kind := n.Prop("fieldType")
	if kind == "" {
		kind = "text"
	}
	classes := fieldClass + " is-field-" + kind
	if n.Prop("fieldRequired") == "true" {
		classes += " is-required"
	}
	return classes
}

// Uses reports a form node.
func Uses(n design.Node) bool { return n.Type == design.NodeForm }

// CSS takes the target's names for the site's text and background colours.
func CSS(text, background string) string {
	return strings.NewReplacer("$text", text, "$background", background).Replace(css)
}

// Words are the sentences a visitor reads that the author does not write.
type Words struct {
	Closed string // the form has nowhere to send to
	Mail   string // sending opens the visitor's own email app
}

// WordsIn are the words for a page's language, or English.
func WordsIn(language string) Words {
	language, _, _ = strings.Cut(strings.ToLower(language), "-")
	switch language {
	case "fr":
		return Words{"Ce formulaire ne peut pas encore recevoir de messages.", "Votre application de messagerie s’ouvrira avec vos réponses. Il vous restera à envoyer le message."}
	case "es":
		return Words{"Este formulario todavía no puede recibir mensajes.", "Se abrirá su aplicación de correo con sus respuestas. Después, envíe el mensaje desde ella."}
	case "pt":
		return Words{"Este formulário ainda não pode receber mensagens.", "A sua aplicação de email abrirá com as suas respostas. Depois, envie a mensagem a partir dela."}
	case "ar":
		return Words{"لا يمكن لهذا النموذج استقبال الرسائل بعد.", "سيفتح تطبيق البريد لديك وفيه إجاباتك، ثم أرسل الرسالة منه."}
	}
	return Words{"This form cannot receive messages yet.", "Your email app will open with your answers in it. Send the message from there."}
}
