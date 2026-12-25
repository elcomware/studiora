package design

import (
	"strings"
	"testing"
)

func TestAuthoringControlsNeedSchema28(t *testing.T) {
	gallery := Node{Type: NodeGroup, Props: map[string]string{"sectionCategory": "gallery", "sectionFrame": "stack", "galleryLayout": "grid", "galleryColumns": "4"}}
	slides := []Node{{Type: NodeSlide}, {Type: NodeSlide}}
	for name, change := range map[string]func(*Document){
		"image shape": func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeImage, Props: map[string]string{"src": "assets/a.png", "imageRatio@mobile": "1:1"}})
		},
		"angle": func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup, Props: map[string]string{"gradientAngle": "30"}})
		},
		"radial page": func(d *Document) { d.Tokens.Body = map[string]string{"gradientType": "radial"} },
		"clear colour": func(d *Document) {
			d.Tokens.Colors = append(d.Tokens.Colors, Color{Slug: "veil", Name: "Veil", Value: "#11223380"})
		},
		"counter": func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeSlideshow, Children: slides, Props: map[string]string{"indicatorStyle": "fraction"}})
		},
		"arrow colour": func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeSlideshow, Children: slides, Props: map[string]string{"arrowBackground": "none", "arrowColor": d.Tokens.Base.Text}})
		},
		"active menu item": func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeMenu, Props: map[string]string{"menu": d.Menus[0].ID, "activeStyle": "line"}})
		},
		"stop at ends": func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeSlideshow, Children: slides, Props: map[string]string{"loop": "false"}})
		},
		"columns": func(d *Document) { d.Pages[0].Nodes = append(d.Pages[0].Nodes, gallery) },
		"page section": func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeButton, Props: map[string]string{"text": "Fees", "page": d.Pages[0].ID, "pageAnchor": "fees"}})
		},
		"after an icon": func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeParagraph, Props: map[string]string{"text": "a", "labelIcon": "star"}}, gallery)
		},
	} {
		t.Run(name, func(t *testing.T) {
			d := load(t, "simple")
			change(&d)
			if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "schema 28") {
				t.Fatalf("an older schema accepted the control: %v", err)
			}
			saved := d.ForWrite()
			if saved.Schema != 28 || saved.PublishedDesign().Schema != 28 {
				t.Fatalf("saved schema %d", saved.Schema)
			}
			if err := saved.Validate(); err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestAuthoringControlRefusals(t *testing.T) {
	for want, change := range map[string]func(*Document){
		"arrowColor must be": func(d *Document) {
			d.Pages[0].Nodes = []Node{{Type: NodeSlideshow, Children: []Node{{Type: NodeSlide}}, Props: map[string]string{"arrowColor": "missing"}}}
		},
		"goes on an image": func(d *Document) {
			d.Pages[0].Nodes = []Node{{Type: NodeGroup, Props: map[string]string{"imageFit": "cover"}}}
		},
		"only on individual images":   func(d *Document) { d.Tokens.Body = map[string]string{"imageFit": "cover"} },
		"text colours must be opaque": func(d *Document) { d.Tokens.Colors[0].Value += "80" },
		"needs a page": func(d *Document) {
			d.Pages[0].Nodes = []Node{{Type: NodeButton, Props: map[string]string{"text": "a", "url": "https://example.com", "pageAnchor": "fees"}}}
		},
		"must be an anchor": func(d *Document) {
			d.Pages[0].Nodes = []Node{{Type: NodeButton, Props: map[string]string{"text": "a", "page": d.Pages[0].ID, "pageAnchor": "No Spaces"}}}
		},
		"configured gallery section": func(d *Document) {
			d.Pages[0].Nodes = []Node{{Type: NodeGroup, Props: map[string]string{"galleryColumns": "3"}}}
		},
		"whole percent from 0 to 100": func(d *Document) {
			d.Pages[0].Nodes = []Node{{Type: NodeGroup, Props: map[string]string{"gradientViaStop": "101"}}}
		},
		"whole degrees from 0 to 359": func(d *Document) {
			d.Pages[0].Nodes = []Node{{Type: NodeGroup, Props: map[string]string{"gradientAngle": "-1"}}}
		},
	} {
		d := load(t, "simple")
		change(&d)
		saved := d.ForWrite()
		if err := saved.Validate(); err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("want %q, got %v", want, err)
		}
	}
}

func TestGradientImage(t *testing.T) {
	for want, g := range map[string]Gradient{
		"linear-gradient(180deg, a, b)":               {From: "a", To: "b"},
		"linear-gradient(30deg, a 10%, m 40%, b 90%)": {Angle: "30", From: "a", Via: "m", To: "b", FromStop: "10", ViaStop: "40", ToStop: "90"},
		"radial-gradient(circle at center, a, b 70%)": {Type: "radial", Angle: "30", From: "a", To: "b", ToStop: "70", ViaStop: "5"},
		"": {From: "a", Via: "m"},
	} {
		if got := g.Image(); got != want {
			t.Errorf("got %q, want %q", got, want)
		}
	}
}
