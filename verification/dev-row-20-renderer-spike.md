# DEV-ROW-20 real Go renderer spike

Tests on isolated source from guide tree a1db232…; combined exact typed node compiler generated the fixture from literal suspicious-looking cells. Actual application SaveDesign accepted it. Static HTML and native WordPress bundle/content kept header, escaped text, literal formula. No native WordPress editor save or Grid parity claim, no shipped UI. Test requires replacing the temporary JSON path with a committed fixture if promoted.

Fixture:

```json
[{"type":"table","props":{"header":"true"},"children":[{"type":"table-row","children":[{"type":"table-cell","props":{"text":"<b>Week</b>"}},{"type":"table-cell","props":{"text":"Budget"}}]},{"type":"table-row","children":[{"type":"table-cell","props":{"text":"A"}},{"type":"table-cell","props":{"text":"=SUM(B3:B4)"}}]}]},{"type":"group","props":{"layout":"grid","gridColumns":"2","gridRows":"2"},"children":[{"type":"group","props":{"gridCell":"true"},"children":[{"type":"paragraph","props":{"text":"<b>Week</b>","fontWeight":"600"}}]},{"type":"group","props":{"gridCell":"true"},"children":[{"type":"paragraph","props":{"text":"Budget","fontWeight":"600"}}]},{"type":"group","props":{"gridCell":"true"},"children":[{"type":"paragraph","props":{"text":"A"}}]},{"type":"group","props":{"gridCell":"true"},"children":[{"type":"paragraph","props":{"text":"=SUM(B3:B4)"}}]}]}]
```

Temporary test:

```go
package studio

import (
	"encoding/json"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestIsolatedSpreadsheetNodeSpike(t *testing.T) {
	e := newEnv()
	p := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, p)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := os.ReadFile("/tmp/st0612/paste-node-fixture.json")
	if err != nil {
		t.Fatal(err)
	}
	var fresh []design.Node
	if err = json.Unmarshal(raw, &fresh); err != nil {
		t.Fatal(err)
	}
	w.Design.Pages[0].Nodes = append(w.Design.Pages[0].Nodes, fresh...)
	if _, err = e.studio.SaveDesign(ctx, p, *w.Design); err != nil {
		t.Fatal(err)
	}
	for _, target := range []string{"html", "wordpress"} {
		out, err := e.studio.ExportTo(ctx, p, target, ExportOptions{Folder: true, Dest: t.TempDir()})
		if err != nil {
			t.Fatal(err)
		}
		var payload string
		for _, a := range out.Artifacts {
			err = filepath.WalkDir(a.Path, func(path string, entry fs.DirEntry, err error) error {
				if err != nil || entry.IsDir() {
					return err
				}
				if !strings.HasSuffix(path, ".html") && !strings.HasSuffix(path, ".xml") {
					return nil
				}
				b, err := os.ReadFile(path)
				if err == nil {
					payload += string(b)
				}
				return err
			})
			if err != nil {
				t.Fatal(err)
			}
		}
		for _, want := range []string{"&lt;b&gt;Week&lt;/b&gt;", "=SUM(B3:B4)", "<th"} {
			if !strings.Contains(payload, want) {
				t.Fatalf("%s missing %s", target, want)
			}
		}
		if strings.Contains(payload, "<b>Week</b>") {
			t.Fatalf("%s renders the clipboard text as HTML", target)
		}
		if target == "wordpress" && !strings.Contains(payload, "wp:table") {
			t.Fatal("WordPress did not emit a native table")
		}
		t.Logf("%s real export kept the semantic header, escaped markup, and literal formula", target)
	}
}
```
