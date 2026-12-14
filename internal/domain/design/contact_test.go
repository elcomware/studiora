package design

import (
	"strings"
	"testing"
)

func TestContactFormVocabulary(t *testing.T) {
	for _, tc := range []struct {
		name  string
		props map[string]string
		want  string
	}{
		{name: "defaults"},
		{name: "custom plain text", props: map[string]string{
			"nameLabel": "Nom et prénom", "emailLabel": "Courriel",
			"messageLabel": "Comments & suggestions", "submitLabel": "Envoyer",
			"privacyPage": "home",
		}},
		{name: "missing privacy page", props: map[string]string{"privacyPage": "missing"}, want: "unknown privacy page"},
		{name: "can't set destination", props: map[string]string{"recipient": "somewhere@example.test"}, want: `no property "recipient"`},
		{name: "blank label", props: map[string]string{"emailLabel": "  "}, want: "emailLabel must be a single line"},
		{name: "line break", props: map[string]string{"submitLabel": "Send\nnow"}, want: "submitLabel must be a single line"},
		{name: "bounded label", props: map[string]string{"submitLabel": strings.Repeat("é", 81)}, want: "at most 80 characters"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			doc := load(t, "simple")
			doc.Pages[0].Nodes = append(doc.Pages[0].Nodes, Node{Type: "contact-form", Props: tc.props})
			found := issues(t, doc)
			if tc.want == "" {
				if len(found) != 0 {
					t.Fatalf("valid contact form refused: %v", found)
				}
			} else if !strings.Contains(strings.Join(found, "\n"), tc.want) {
				t.Fatalf("want issue %q, got %v", tc.want, found)
			}
		})
	}
}
