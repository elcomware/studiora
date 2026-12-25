package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/stylecss"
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
		})
	}
}

// The block's inline width would beat a device rule, so a width that changes
// per device sizes the picture through the style class only.
func TestPerDeviceImageWidthUsesOnlyTheStyleClass(t *testing.T) {
	for _, caption := range []string{"", "Firing"} {
		d := loadStarter(t, "simple")
		node := design.Node{Type: design.NodeImage, Props: map[string]string{
			"src": "https://example.com/kiln.png", "alt": "Kiln", "width": "10rem", "width@tablet": "18rem", "caption": caption}}
		d.Templates[0].Nodes = append(d.Templates[0].Nodes, node)
		bundle := compileStarterTheme(t, d)
		markup := string(bundle.Files[bundle.Root+"/templates/"+d.Templates[0].ID+".html"])
		theme := string(bundle.Files[bundle.Root+"/theme.json"])
		checkBlocks(t, "per device", markup)
		if strings.Contains(markup, "is-resized") || strings.Contains(markup, "width:10rem") {
			t.Errorf("the block has an inline width:\n%s", markup)
		}
		picture := ":root ." + stylecss.Class(node) + `:where(figure) \u003e :where(img)`
		base, tablet := strings.Index(theme, "width: 10rem"), strings.Index(theme, "width: 18rem")
		if !strings.Contains(theme, picture) || base < 0 || tablet < base {
			t.Errorf("caption %q: want the picture sized at 10rem, then 18rem from tablet up", caption)
		}
	}
}

func TestImageShapeIsTheBlocksOwn(t *testing.T) {
	image := func(props map[string]string) design.Node {
		props["src"], props["alt"] = "https://example.com/kiln.png", "Kiln"
		return design.Node{Type: design.NodeImage, Props: props}
	}
	for name, tc := range map[string]struct {
		node design.Node
		want string
	}{
		"ratio crops by default": {image(map[string]string{"imageRatio": "16:9"}), `{"aspectRatio":"16/9","className":"CLASS","scale":"cover"} --><figure class="wp-block-image CLASS"><img src="https://example.com/kiln.png" alt="Kiln" style="aspect-ratio:16/9;object-fit:cover"/>`},
		"square, whole photo":    {image(map[string]string{"imageRatio": "1:1", "imageFit": "contain", "width": "300px"}), `{"aspectRatio":"1","className":"CLASS","scale":"contain","width":"300px"} --><figure class="wp-block-image is-resized CLASS"><img src="https://example.com/kiln.png" alt="Kiln" style="aspect-ratio:1;object-fit:contain;width:300px"/>`},
		"per device":             {image(map[string]string{"imageRatio": "16:9", "imageRatio@mobile": "1:1"}), `{"className":"CLASS"} --><figure class="wp-block-image CLASS"><img src="https://example.com/kiln.png" alt="Kiln"/>`},
	} {
		d := loadStarter(t, "simple")
		d.Templates[0].Nodes = append(d.Templates[0].Nodes, tc.node)
		upgraded := d.ForWrite()
		bundle := compileStarterTheme(t, &upgraded)
		markup := string(bundle.Files[bundle.Root+"/templates/"+d.Templates[0].ID+".html"])
		checkBlocks(t, name, markup)
		if want := strings.ReplaceAll(tc.want, "CLASS", stylecss.Class(tc.node)); !strings.Contains(markup, want) {
			t.Errorf("%s: missing %s in\n%s", name, want, markup)
		}
	}
}
