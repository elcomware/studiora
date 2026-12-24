package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestImageWidthReachesWordPress(t *testing.T) {
	image := func(props ...string) design.Node {
		m := map[string]string{"src": "https://example.com/kiln.png", "alt": "Kiln"}
		for i := 0; i < len(props); i += 2 {
			m[props[i]] = props[i+1]
		}
		return design.Node{Type: design.NodeImage, Props: m}
	}
	native := `<!-- wp:image {"width":"57px"} --><figure class="wp-block-image is-resized"><img src="https://example.com/kiln.png" alt="Kiln" style="width:57px"/></figure>`
	for _, tc := range []struct {
		name  string
		node  design.Node
		block string // exact markup, when the width is the block's own
		rules []string
	}{
		{"no width", image(), `<!-- wp:image --><figure class="wp-block-image"><img src="https://example.com/kiln.png" alt="Kiln"/></figure>`, nil},
		{"length", image("width", "57px"), native, nil},
		{"percentage with caption", image("width", "60%", "caption", "Firing"), `<!-- wp:image {"width":"60%"} --><figure class="wp-block-image is-resized"><img src="https://example.com/kiln.png" alt="Kiln" style="width:60%"/><figcaption class="wp-element-caption">Firing</figcaption></figure>`, nil},
		{"percentage", image("width", "60%"), "", []string{" { width: 60%; max-width: 100%; }", " > img { width: 100%; }"}},
		{"photo label", image("width", "20rem", "caption", "Firing", "captionPlacement", "overlay"), "", []string{" { width: 20rem; max-width: 100%; }"}},
		{"per device", image("width", "10rem", "width@tablet", "18rem"), "", []string{" { width: 10rem; max-width: 100%; }", " > img { width: 100%; }"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d := loadStarter(t, "simple")
			d.Templates[0].Nodes = append(d.Templates[0].Nodes, tc.node)
			upgraded := d.ForWrite()
			bundle := compileStarterTheme(t, &upgraded)
			markup := string(bundle.Files[bundle.Root+"/templates/"+d.Templates[0].ID+".html"])
			theme := string(bundle.Files[bundle.Root+"/theme.json"])
			checkBlocks(t, tc.name, markup)
			class := figureWidthClass(tc.node)
			if tc.block != "" {
				if class != "" || !strings.Contains(strings.ReplaceAll(markup, "\n", ""), tc.block) {
					t.Fatalf("missing native block %s in\n%s", tc.block, markup)
				}
				return
			}
			if class == "" || strings.Count(markup, class) != 2 || strings.Contains(markup, "is-resized") {
				t.Fatalf("figure class %q is not in the block and its markup, or the block also has a width:\n%s", class, markup)
			}
			for _, rule := range tc.rules {
				if !strings.Contains(theme, ":root ."+class+strings.ReplaceAll(rule, ">", `\u003e`)) {
					t.Errorf("missing rule %q", rule)
				}
			}
			if tc.name == "per device" && strings.Index(theme, class) > strings.Index(theme, "width: 18rem") {
				t.Error("the base width must come before the device width")
			}
		})
	}
}
