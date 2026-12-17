package html

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
	"studiora/tests/fidelity/fixtures/gridplacement"
)

func TestSpannedGridKeepsNativeDocumentOrderAndOriginalCellPaths(t *testing.T) {
	for _, dir := range []string{"ltr", "rtl"} {
		t.Run(dir, func(t *testing.T) {
			d := loadStarter(t, "simple")
			d.Site = &design.Site{Direction: dir, Language: "en"}
			d.Pages[0].Nodes = []design.Node{gridplacement.Magazine()}
			ready := d.ForWrite()
			src := ports.Source{Name: "Spanned magazine", Slug: "probe", Design: &ready}
			b := compile(t, src)
			page := string(b.Files["probe/index.html"])
			for _, token := range []string{`id="span-grid"`, "data-grid-placement", "--studiora-column-start:1", "--studiora-column-span:2", "--studiora-row-span:2", "--studiora-column-start:3", "--studiora-row-start:2", `dir="` + dir + `"`} {
				if !strings.Contains(page, token) {
					t.Errorf("static output is missing %q", token)
				}
			}
			prev := -1
			for _, label := range []string{"Leading spanned story", "Aside spanned story", "Closing spanned story"} {
				i := strings.Index(page, label)
				if i <= prev {
					t.Fatalf("content missing or out of order: %s", label)
				}
				prev = i
			}
			if strings.Count(page, " data-grid-cell") != 3 {
				t.Error("static output must not render covered blank cell groups")
			}
			css := string(b.Files["probe/"+Stylesheet])
			if !strings.Contains(css, "grid-column: var(--studiora-column-start) / span var(--studiora-column-span)") ||
				!strings.Contains(css, "grid-row: var(--studiora-row-start) / span var(--studiora-row-span)") {
				t.Error("static stylesheet must carry logical placement")
			}
			if dest := os.Getenv("STUDIORA_GRID_PLACEMENT_PROBE_DIR"); dest != "" {
				for name, data := range b.Files {
					out := filepath.Join(dest, dir, name)
					if err := os.MkdirAll(filepath.Dir(out), 0o700); err != nil {
						t.Fatal(err)
					}
					if err := os.WriteFile(out, data, 0o600); err != nil {
						t.Fatal(err)
					}
				}
			}
			src.Preview = true
			p := compile(t, src)
			author := string(p.Files["probe/index.html"])
			for _, index := range []string{"0", "2", "5"} {
				if !strings.Contains(author, `data-studiora="page:home/0/`+index+`"`) {
					t.Errorf("editor path %s was compacted", index)
				}
			}
			for _, index := range []string{"1", "3", "4"} {
				if strings.Contains(author, `data-studiora="page:home/0/`+index+`"`) {
					t.Errorf("covered placeholder %s was rendered", index)
				}
			}
		})
	}
}

func TestLegacyGridDoesNotShipPlacementCSS(t *testing.T) {
	d := loadStarter(t, "simple")
	grid := gridplacement.Magazine()
	delete(grid.Children[0].Props, "gridColumnSpan")
	delete(grid.Children[0].Props, "gridRowSpan")
	d.Pages[0].Nodes = []design.Node{grid}
	b := compile(t, ports.Source{Name: "Legacy", Slug: "legacy", Design: d})
	page := string(b.Files["legacy/index.html"])
	styles := string(b.Files["legacy/"+Stylesheet])
	if strings.Count(page, " data-grid-cell") != 6 || strings.Contains(page, "data-grid-placement") || strings.Contains(styles, "--studiora-row-span") {
		t.Fatal("the ordinary grid lost an editable cell or shipped unused placement code")
	}
}

func TestSpannedGridOmitsVacanciesButPreservesAnEmptyAuthoredAnchor(t *testing.T) {
	d := loadStarter(t, "simple")
	n := gridplacement.Magazine()
	n.Props["gridRows"] = "3"
	n.Children = append(n.Children, design.Node{Type: design.NodeGroup, Props: map[string]string{"gridCell": "true"}},
		design.Node{Type: design.NodeGroup, Props: map[string]string{"gridCell": "true", "anchor": "kept-empty-address"}},
		design.Node{Type: design.NodeGroup, Props: map[string]string{"gridCell": "true"}})
	d.Pages[0].Nodes = []design.Node{n}
	ready := d.ForWrite()
	src := ports.Source{Name: "Grid vacancies", Slug: "vacancies", Design: &ready}
	public := string(compile(t, src).Files["vacancies/index.html"])
	if strings.Count(public, " data-grid-cell") != 4 || !strings.Contains(public, `id="kept-empty-address"`) || strings.Contains(public, " data-grid-vacant") {
		t.Fatal("public projection dropped an authored anchor or leaked an unadorned vacancy")
	}
	src.Preview = true
	preview := string(compile(t, src).Files["vacancies/index.html"])
	if strings.Count(preview, " data-grid-vacant") != 2 ||
		!strings.Contains(preview, `data-studiora="page:home/0/6"`) ||
		!strings.Contains(preview, `data-studiora="page:home/0/8"`) {
		t.Fatal("preview no longer has the original edit addresses on available slots")
	}
}
