package design

import (
	"strings"
	"testing"
)

func TestBackgroundChoiceIsProtectedAndChecked(t *testing.T) {
	build := func(kind NodeType, props map[string]string) *Document {
		d := load(t, "simple")
		d.Pages[0].Nodes = []Node{{Type: kind, Props: props}}
		return &d
	}
	good := map[string]string{"backgroundMode": "slideshow", "backgroundImage": "assets/a.webp", "backgroundImage3": "assets/c.webp",
		"backgroundSeconds": "8", "backgroundButton": "center"}
	d := build(NodeGroup, good)
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "schema 28") {
		t.Errorf("an older schema accepted the choice: %v", err)
	}
	written := d.ForWrite()
	if written.Schema != AuthoringControlsSchemaVersion {
		t.Errorf("schema = %d", written.Schema)
	}
	if err := written.Validate(); err != nil {
		t.Error(err)
	}
	choice, ok := written.Pages[0].Nodes[0].BackgroundChoice()
	if !ok || len(choice.Slides) != 1 || choice.Seconds != 8 || choice.Button != "center" || !choice.Moves() {
		t.Errorf("choice = %+v", choice)
	}
	for name, bad := range map[string]*Document{
		"mode":    build(NodeGroup, map[string]string{"backgroundMode": "popup"}),
		"seconds": build(NodeGroup, map[string]string{"backgroundMode": "slideshow", "backgroundSeconds": "2"}),
		"signed":  build(NodeGroup, map[string]string{"backgroundMode": "slideshow", "backgroundSeconds": "+9"}),
		"slide":   build(NodeGroup, map[string]string{"backgroundMode": "slideshow", "backgroundImage2": `assets/a").webp`}),
		"script":  build(NodeGroup, map[string]string{"backgroundMode": "slideshow", "backgroundImage2": "javascript:x"}),
		"device":  build(NodeGroup, map[string]string{"backgroundMode@tablet": "video"}),
		"owner":   build(NodeColumns, map[string]string{"backgroundMode": "video"}),
	} {
		doc := bad.ForWrite()
		if doc.Validate() == nil {
			t.Errorf("%s was accepted", name)
		}
	}
}

func TestOnlyWhatMovesNeedsAButton(t *testing.T) {
	for _, c := range []BackgroundChoice{{Mode: BackgroundPicture}, {Mode: BackgroundSlideshow}, {Mode: BackgroundVideo}} {
		if c.Moves() {
			t.Errorf("%s without files moves", c.Mode)
		}
	}
	if !(BackgroundChoice{Mode: BackgroundColours}).Moves() || !(BackgroundChoice{Mode: BackgroundVideo, Video: "a.mp4"}).Moves() {
		t.Error("colours and a video move")
	}
}
