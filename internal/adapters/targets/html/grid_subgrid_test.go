package html

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestNestedGridFollowsOnlyEligibleParentColumns(t *testing.T) {
	node := func(kind design.NodeType, props map[string]string, children ...design.Node) design.Node {
		return design.Node{Type: kind, Props: props, Children: children}
	}
	cell := func(p map[string]string, children ...design.Node) design.Node {
		if p == nil {
			p = map[string]string{}
		}
		p["gridCell"] = "true"
		return node(design.NodeGroup, p, children...)
	}
	text := func(s string) design.Node { return node(design.NodeParagraph, map[string]string{"text": s}) }
	for _, dir := range []string{"ltr", "rtl"} {
		for _, state := range []string{"on", "off", "dormant"} {
			t.Run(dir+"/"+state, func(t *testing.T) {
				childProps := map[string]string{"layout": "grid", "gridColumns": "2", "gridRows": "1", "columnGap": "34px", "rowGap": "27px", "anchor": "nested"}
				if state != "off" {
					childProps["gridFollowParentColumns"] = "true"
				}
				child := node(design.NodeGroup, childProps, cell(nil, text("Nested title")), cell(nil, text("Nested price")))
				bridge := map[string]string{"gridColumnSpan": "2"}
				if state == "dormant" {
					bridge["gap"] = "15px"
				}
				parent := node(design.NodeGroup, map[string]string{"layout": "grid", "gridColumns": "3", "gridRows": "1", "columnGap": "12px", "anchor": "parent-grid"}, cell(nil, text("Lead panel")), cell(bridge, child), cell(nil))
				d := loadStarter(t, "simple")
				d.Site = &design.Site{Direction: dir, Language: "en"}
				d.Pages[0].Nodes = []design.Node{parent}
				write := d.ForWrite()
				if err := write.Validate(); err != nil {
					t.Fatal(err)
				}
				for _, preview := range []bool{false, true} {
					b := compile(t, ports.Source{Name: "Subgrid proof", Slug: "probe", Design: &write, Preview: preview})
					page := string(b.Files["probe/index.html"])
					css := string(b.Files["probe/"+Stylesheet])
					if got := strings.Count(page, " data-grid-column-bridge"); (state == "on" && got != 1) || (state != "on" && got != 0) {
						t.Errorf("state %s, preview %v: bridge count %d", state, preview, got)
					}
					if state == "on" && (!strings.Contains(css, "grid-template-columns: subgrid") || !strings.Contains(css, "column-gap: normal")) {
						t.Error("desktop follow CSS missing")
					}
					if state == "off" && strings.Contains(css, "grid-template-columns: subgrid") {
						t.Error("ordinary projects should not ship dormant CSS")
					}
					prev := 0
					for _, s := range []string{"Lead panel", "Nested title", "Nested price"} {
						at := strings.Index(page, s)
						if at <= prev {
							t.Fatalf("%s out of document order", s)
						}
						prev = at
					}
					if !preview {
						if dest := os.Getenv("STUDIORA_SUBGRID_PROBE_DIR"); dest != "" {
							for name, data := range b.Files {
								path := filepath.Join(dest, dir, state, name)
								if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
									t.Fatal(err)
								}
								if err := os.WriteFile(path, data, 0o600); err != nil {
									t.Fatal(err)
								}
							}
						}
					}
				}
			})
		}
	}
}
