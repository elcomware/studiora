package design

import (
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

// The kinds of answer a form field takes; "" is a line of text.
const (
	FieldLong   = "long"
	FieldEmail  = "email"
	FieldPhone  = "phone"
	FieldNumber = "number"
	FieldDate   = "date"
	FieldAgree  = "agree" // one box to tick
)

// maxFormAnswers bounds what one form can ask, choices included.
const maxFormAnswers = 40

// An address goes into a link, so it holds nothing a link would read.
var formEmailRe = regexp.MustCompile(`^[A-Za-z0-9._+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$`)

func (v *validator) form(path string, n Node) {
	switch n.Type {
	case NodeForm:
		if v.inForm > 0 {
			v.add(path, "a form cannot be inside another form")
		}
		v.formLine(path, n, "text", 80)
		v.formLine(path, n, "formName", 80)
		v.formLine(path, n, "formThanks", 300)
		if email := n.Prop("formEmail"); email != "" && (len(email) > 254 || !formEmailRe.MatchString(email)) {
			v.add(path, "a form's email address must look like name@example.org, got %q", email)
		}
		if formAnswers(n.Children) > maxFormAnswers {
			v.add(path, "a form can ask at most %d questions", maxFormAnswers)
		}
	case NodeFormField:
		if v.inForm == 0 {
			v.add(path, "a form field must be inside a form")
		}
		v.formLine(path, n, "text", 120)
		v.formLine(path, n, "fieldHelp", 200)
	case NodeContactForm:
		if v.inForm > 0 {
			v.add(path, "a contact form cannot be inside another form")
		}
	}
}

func (v *validator) formLine(path string, n Node, field string, most int) {
	value := n.Prop(field)
	if value != "" && (strings.TrimSpace(value) == "" || strings.ContainsFunc(value, unicode.IsControl) ||
		strings.ContainsAny(value, "\u2028\u2029") || utf8.RuneCountInString(value) > most) {
		v.add(path, "%s must be a single line of at most %d characters", field, most)
	}
}

func formAnswers(nodes []Node) int {
	count := 0
	for _, n := range nodes {
		if n.Type == NodeFormField || n.Type == NodeChoice {
			count++
		}
		count += formAnswers(n.Children)
	}
	return count
}
