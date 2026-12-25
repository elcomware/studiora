package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestLabelIconsRenderInsideTheirOneSemanticElement(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Read & apply", "url": "/apply/", "labelIcon": "star"}},
		design.Node{Type: design.NodeHeading, Props: map[string]string{"text": "A heading", "level": "3", "labelIcon": "assets/icon-local.svg", "labelIconPosition": "end"}},
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Plain after a missing icon", "labelIcon": "assets/icon-unavailable.svg"}},
	)
	normalized := d.ForWrite()
	d = &normalized
	src := ports.Source{Design: d, Assets: map[string][]byte{"icon-local.svg": []byte("<svg/>")}}
	output := compile(t, src)
	src.Preview = true
	canvas, err := (Target{}).RenderCanvas(src, d.Pages[0].ID, "")
	if err != nil {
		t.Fatal(err)
	}
	for _, body := range []string{string(output.Files["site/index.html"]), withoutLabelCopy(canvas.Body)} {
		for _, want := range []string{
			`href="/apply/"`,
			`class="studiora-label-icon is-start" aria-hidden="true"><svg`,
			`</svg></span>Read &amp; apply</a>`,
			`<span class="studiora-label-icon is-end" aria-hidden="true"><img`,
			`assets/icon-local.svg" alt=""></span></h3>`,
			`Plain after a missing icon</p>`,
		} {
			if !strings.Contains(body, want) {
				t.Errorf("missing %q", want)
			}
		}
		if strings.Contains(body, "icon-unavailable.svg") {
			t.Error("broken asset should fall back to undecorated text")
		}
	}
}
