package html

import (
	"fmt"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestStaticContactFormIsHonest(t *testing.T) {
	d := loadStarter(t, "simple")
	at := fmt.Sprintf("page:%s/%d", d.Pages[0].ID, len(d.Pages[0].Nodes))
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeContactForm, Props: map[string]string{
		"nameLabel":   "Name <required>",
		"privacyPage": "home",
		"submitLabel": "Send a message",
	}})

	for _, preview := range []bool{false, true} {
		t.Run(fmt.Sprintf("preview=%t", preview), func(t *testing.T) {
			src := ports.Source{Design: d, Preview: preview}
			bundle := compile(t, src)
			page := string(bundle.Files["site/index.html"])
			if strings.Contains(page, "<form") || strings.Contains(page, "Name <required>") {
				t.Fatalf("static target offered a form endpoint or emitted raw label HTML")
			}
			if !strings.Contains(page, `class="studiora-contact"`) || !strings.Contains(page, `href="./">Privacy policy</a>`) {
				t.Fatal("missing contact note or privacy page")
			}
			if preview {
				for _, want := range []string{`data-studiora="` + at + `"`, "Name &lt;required&gt;", `<fieldset disabled>`, `type="email"`, "Send a message"} {
					if !strings.Contains(page, want) {
						t.Errorf("preview lacks %q", want)
					}
				}
			} else if strings.Contains(page, "Send a message") || !strings.Contains(page, "This form cannot send messages on this site.") {
				t.Error("export must give an explicit notice, not a dead Send control")
			}
			for _, issue := range (Target{}).Compatibility(src) {
				if issue.Path == at && strings.Contains(issue.Message, "delivery") {
					return
				}
			}
			t.Error("missing exact-node compatibility alert")
		})
	}
}
