package html

import (
	"strings"
	"testing"

	"studiora/internal/adapters/targets/backdrop"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestChosenBackgroundStaysInItsGroup(t *testing.T) {
	d := loadStarter(t, "simple")
	ink, paper := d.Tokens.Base.Text, d.Tokens.Base.Background
	group := func(mode string) design.Node {
		return design.Node{Type: design.NodeGroup, Props: map[string]string{
			"backgroundMode": mode, "backgroundVideo": "assets/film.webm", "backgroundImage": "assets/still.webp", "backgroundImage@tablet": "assets/wide.webp",
			"backgroundImage2": "assets/two.webp", "backgroundImage3": "assets/gone.webp", "backgroundButton": "start", "backgroundPosition": "top",
			"gradientFrom": ink, "gradientTo": paper,
		}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Words " + mode}}}}
	}
	d.Pages[0].Nodes = nil
	for _, mode := range design.BackgroundModes {
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, group(mode))
	}
	doc := d.ForWrite()
	src := ports.Source{Kind: project.KindSite, Slug: "proof", Design: &doc, Assets: map[string][]byte{
		"film.webm": {1}, "still.webp": {1}, "wide.webp": {1}, "two.webp": {1}}}
	compiled, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	files := compiled[0].Files
	page, css := string(files["proof/index.html"]), string(files["proof/"+Stylesheet])
	if len(files["proof/"+backdrop.Script]) == 0 || !strings.Contains(page, `<script src="`+backdrop.Script+`" defer>`) {
		t.Error("the button's script is missing")
	}
	if strings.Count(page, "<video") != 1 || strings.Contains(page, "<dialog") || strings.Contains(page, " controls") {
		t.Error("only the video choice plays a video, inside its group")
	}
	for _, want := range []string{
		`is-video" data-seconds="6" data-button="start" aria-hidden="true"><span class="studiora-background-picture is-current"></span><video class="studiora-background-video" src="assets/film.webm" autoplay muted loop playsinline`,
		`is-slideshow" data-seconds="6" data-button="start" aria-hidden="true"><span class="studiora-background-picture is-current"></span><span class="studiora-background-picture" data-image="assets/two.webp"></span></div>`,
		`is-colours" data-seconds="6" data-button="start" aria-hidden="true"><span class="studiora-background-flow"></span></div>`,
		`has-background-video has-background-colours`,
	} {
		if !strings.Contains(page, want) {
			t.Errorf("the page lacks %s", want)
		}
	}
	video, colours := "."+stylecss.Class(group("video")), "."+stylecss.Class(group("colours"))
	for _, want := range []string{
		video + ` > .studiora-background-media > .studiora-background-picture:first-child { background-image: var(--studiora-background-still, url("assets/still.webp")); }`,
		`  ` + video + ` > .studiora-background-media > .studiora-background-picture:first-child { background-image: var(--studiora-background-still, url("assets/wide.webp")); }`,
		video + ` > .studiora-background-media > .studiora-background-picture { background-position: top; }`,
		video + `.has-background-video::before { background-image: linear-gradient(`,
		video + `.has-background-video.has-background-colours::before { background-image: none; }`,
		colours + ` > .studiora-background-media > .studiora-background-flow { --studiora-flow-1: var(--color-` + ink + `)`,
	} {
		if !strings.Contains(css, want) {
			t.Errorf("the stylesheet lacks %s", want)
		}
	}
	if strings.Contains(css, colours+".has-background-video::before { background-image: linear-gradient(") {
		t.Error("moving colours are also drawn as a still tint")
	}
	reported := false
	for _, issue := range (Target{}).Compatibility(src) {
		reported = reported || strings.Contains(issue.Message, "gone.webp")
	}
	if !reported {
		t.Error("a missing slide is not reported")
	}

	src.Preview = true
	compiled, err = (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if got := strings.Count(string(compiled[0].Files["proof/index.html"]), `<button type="button" class="studiora-background-button is-start"`); got != 3 {
		t.Errorf("the canvas shows %d buttons, want one for each choice that moves", got)
	}
}
