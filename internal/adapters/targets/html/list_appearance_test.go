package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestListMarkerAppearanceIsPublishedOnNativeNumbers(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{
		Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "7", "markerColor": "accent", "markerScale": "large", "markerGap": "wide"},
		Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "Read my unstyled words"}}},
	})
	site := compile(t, ports.Source{Design: d})
	page := string(site.Files["site/index.html"])
	css := string(site.Files["site/studiora.css"])
	for _, want := range []string{`<ol class="list studiora-marker-color-accent studiora-marker-size-large studiora-marker-gap-wide" start="7">`, ">Read my unstyled words</li>"} {
		if !strings.Contains(page, want) {
			t.Errorf("export lost native markup %q", want)
		}
	}
	for _, want := range []string{".studiora-marker-color-accent > li::marker { color: var(--color-accent); }", ".studiora-marker-size-large > li::marker { font-size: 1.25em; }", ".studiora-marker-gap-wide > li { padding-inline-start: 0.5em; }"} {
		if !strings.Contains(css, want) {
			t.Errorf("export lost scoped marker style %q", want)
		}
	}
}
