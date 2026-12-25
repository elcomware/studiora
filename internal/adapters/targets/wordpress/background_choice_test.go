package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/backdrop"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestChosenBackgroundCanChangeInWordPress(t *testing.T) {
	d := loadStarter(t, "simple")
	hero := design.Node{Type: design.NodeGroup, Props: map[string]string{
		"backgroundMode": "video", "backgroundVideo": "assets/film.webm", "backgroundImage": "assets/still.webp", "backgroundImage2": "https://example.com/it's.webp",
		"gradientFrom": d.Tokens.Base.Text, "gradientTo": d.Tokens.Base.Background,
	}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Words"}}}}
	d.Pages[0].Nodes = []design.Node{hero}
	doc := d.ForWrite()
	src := ports.Source{Kind: project.KindSite, Slug: "proof", Design: &doc, Assets: map[string][]byte{"film.webm": {1}, "still.webp": {1}}}
	w := &blockWriter{doc: &doc}
	w.node(hero)
	checkBlocks(t, "hero", w.b.String())
	if strings.Contains(w.b.String(), "<video") {
		t.Error("the saved block must stay an ordinary editable Group")
	}
	hero.Props["backgroundImage2"] = ""
	doc.Pages[0].Nodes = []design.Node{hero}
	compiled, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	files := compiled[0].Files
	for _, name := range []string{backdrop.Script, backgroundView, backgroundEditorScript} {
		if len(files["proof/"+name]) == 0 {
			t.Errorf("the theme misses %s", name)
		}
	}
	view := string(files["proof/"+backgroundView])
	for _, want := range []string{`"` + stylecss.Class(hero) + `":{"mode":"video","picture":"assets/still.webp","slides":[],"video":"assets/film.webm","seconds":6`, "render_block_core/group", "enqueue_block_editor_assets"} {
		if !strings.Contains(view, want) {
			t.Errorf("%s lacks %s", backgroundView, want)
		}
	}
	functions := string(files["proof/functions.php"])
	if !strings.Contains(functions, backgroundView) || strings.Contains(functions, "$regions") {
		t.Error("the theme must draw a chosen background once")
	}
	if css := string(files["proof/studiora-assets.css"]); !strings.Contains(css, `:not(.has-background-video) { background-image: linear-gradient(`) || !strings.Contains(css, `var(--studiora-background-still, url("assets/still.webp"))`) {
		t.Error("the block editor cannot show the still under its tint")
	}
	if !strings.Contains(string(files["proof/theme.json"]), "studiora-background-button") {
		t.Error("the theme misses the button's styles")
	}
}

func TestThemeWithoutAChoiceShipsNoBackgroundFiles(t *testing.T) {
	d := loadStarter(t, "simple")
	compiled, err := (Target{}).Compile(ports.Source{Kind: project.KindSite, Slug: "proof", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	if len(compiled[0].Files["proof/"+backgroundView]) != 0 {
		t.Error("an unused renderer was shipped")
	}
}
