package wordpress

import (
	_ "embed"
	"encoding/json"
	"strings"

	"studiora/internal/adapters/targets/backdrop"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

const (
	backgroundView         = "studiora-background.php"
	backgroundEditorScript = "studiora-background-editor.js"
)

//go:embed studiora-background.php
var backgroundPHP string

//go:embed studiora-background-editor.js
var backgroundEditorJS []byte

const backgroundEditingNote = "The generated theme draws this background. In the WordPress editor, select the group to change it between a picture, a slideshow, moving colours and a video in its Background panel. The editor shows the picture; the page shows it moving."

// themeBackground is what the theme and its editor panel know of one choice.
type themeBackground struct {
	Mode    string   `json:"mode"`
	Picture string   `json:"picture"`
	Slides  []string `json:"slides"`
	Video   string   `json:"video"`
	Seconds int      `json:"seconds"`
	Button  string   `json:"button"`
	Colours []string `json:"colours"`
}

func shippableFile(ref string, src ports.Source) string {
	file, _ := backgroundVideoSource(ref, src.AssetSize)
	return file
}

// shipBackgrounds puts the renderer, its scripts and every chosen background
// in the theme. Groups that look alike share a style class, and so an entry.
func shipBackgrounds(put func(string, []byte), src ports.Source) bool {
	backgrounds := map[string]themeBackground{}
	for _, styled := range stylecss.Collect(src.Design) {
		n := styled.Node
		choice, ok := n.BackgroundChoice()
		if !ok {
			continue
		}
		entry := themeBackground{Mode: choice.Mode, Picture: shippableFile(n.Prop("backgroundImage"), src), Video: shippableFile(choice.Video, src),
			Seconds: choice.Seconds, Button: choice.Button, Slides: []string{}, Colours: []string{}}
		for _, slide := range choice.Slides {
			if file := shippableFile(slide, src); file != "" {
				entry.Slides = append(entry.Slides, file)
			}
		}
		if n.Prop("gradientFrom") != "" && n.Prop("gradientTo") != "" {
			via := n.Prop("gradientVia")
			if via == "" {
				via = n.Prop("gradientTo")
			}
			for _, slug := range []string{n.Prop("gradientFrom"), via, n.Prop("gradientTo")} {
				colour, _ := src.Design.Tokens.Color(slug)
				entry.Colours = append(entry.Colours, colour.Value)
			}
		}
		backgrounds[styled.Class] = entry
	}
	if len(backgrounds) == 0 {
		return false
	}
	data, err := json.Marshal(backgrounds)
	if err != nil {
		return false // strings and numbers always encode
	}
	literal := phpQuote(string(data))
	put(backgroundView, []byte(strings.Replace(backgroundPHP, "'STUDIORA-BACKGROUNDS'", literal, 1)))
	put(backgroundEditorScript, backgroundEditorJS)
	put(backdrop.Script, []byte(backdrop.JS))
	return true
}

func choosesBackground(n design.Node) bool {
	_, ok := n.BackgroundChoice()
	return ok
}
