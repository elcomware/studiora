package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
)

func TestContactFormCompilesAsOptionalWordPressDelivery(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	node := design.Node{Type: design.NodeContactForm, Props: map[string]string{
		"nameLabel": `Name & "pronouns"`, "privacyPage": "home",
	}}
	src.Design.Pages[1].Nodes = append(src.Design.Pages[1].Nodes, node)
	src.Design.Templates[0].Nodes = append(src.Design.Templates[0].Nodes, node)

	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if len(bundles) != 3 || bundles[0].Kind != export.KindTheme ||
		bundles[1].Kind != export.KindContent || bundles[2].Kind != export.KindPlugin ||
		bundles[2].Root != "studiora-contact" {
		t.Fatalf("want theme, content and optional contact plugin, got %d bundles", len(bundles))
	}
	content := string(bundles[1].Files["acme-content/content.xml"])
	theme := string(bundles[0].Files["acme/templates/"+src.Design.Templates[0].ID+".html"])
	for _, name := range []string{"content", "theme"} {
		s := map[string]string{"content": content, "theme": theme}[name]
		for _, want := range []string{`<!-- wp:html -->`, `data-studiora-contact="1"`, `Name &amp; &#34;pronouns&#34;`, "This form is not set up to receive messages yet."} {
			if !strings.Contains(s, want) {
				t.Errorf("%s lacks %q", name, want)
			}
		}
		if strings.Contains(s, "<form") {
			t.Errorf("%s has an active form without the plugin", name)
		}
	}
	optional := bundles[2].Files
	if len(optional["studiora-contact/studiora-contact.php"]) == 0 {
		t.Fatal("missing installable contact plugin")
	}
	for name := range optional {
		if strings.Contains(name, "rest") || strings.Contains(name, "sync") || strings.Contains(name, "content.php") {
			t.Fatalf("desktop preview file leaked into production plugin: %s", name)
		}
	}

	src.Live = true
	bundles, err = (Target{}).Compile(src)
	if err != nil || len(bundles) != 2 {
		t.Fatalf("live preview must omit the delivery plugin: %d bundles, %v", len(bundles), err)
	}
}
