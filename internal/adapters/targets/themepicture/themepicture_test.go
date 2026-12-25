package themepicture

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"testing"

	"studiora/internal/domain/design"
)

func sample() *design.Document {
	return &design.Document{
		Tokens: design.Tokens{
			Colors: []design.Color{{Slug: "paper", Value: "#ffffff"}, {Slug: "ink", Value: "#101010"}, {Slug: "brand", Value: "#aa3300"}},
			Base:   design.Base{Background: "paper", Text: "ink"},
			Elements: map[string]map[string]string{
				"button": {"background": "brand"},
			},
		},
		Pages: []design.Page{{ID: "home", Home: true, Status: design.PagePublished, Nodes: []design.Node{{
			Type: design.NodeGroup, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Label"}},
				{Type: design.NodeHeading, Props: map[string]string{"text": "A clear headline"}},
				{Type: design.NodeParagraph, Props: map[string]string{"text": "What it is about."}},
				{Type: design.NodeButton, Props: map[string]string{"text": "Start"}},
				{Type: design.NodeImage, Props: map[string]string{"src": "assets/mark.svg"}},
				{Type: design.NodeImage, Props: map[string]string{"src": "assets/house.png"}},
			},
		}}}},
	}
}

func greenPicture(t *testing.T) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, 40, 30))
	for i := range img.Pix {
		img.Pix[i] = 255
		if i%4 == 0 || i%4 == 2 {
			img.Pix[i] = 0
		}
	}
	var out bytes.Buffer
	if err := png.Encode(&out, img); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

func TestReadsTheOpeningOfTheHomePage(t *testing.T) {
	d := sample()
	got := read(d)
	if got.title != "A clear headline" || got.lead != "What it is about." || got.button != "Start" {
		t.Errorf("read %+v", got)
	}
	if PictureName(d) != "house.png" || got.behind {
		t.Errorf("picture = %q behind %v; a vector mark is not a photo", got.picture, got.behind)
	}
	d.Pages[0].Nodes[0].Props = map[string]string{"backgroundImage": "assets/hero.jpg"}
	if got := read(d); got.picture != "hero.jpg" || !got.behind {
		t.Errorf("hero background not used: %+v", got)
	}
}

func TestDrawsTheDesign(t *testing.T) {
	d := sample()
	img, err := Draw(d, "Site", greenPicture(t))
	if err != nil {
		t.Fatal(err)
	}
	if img.Bounds() != image.Rect(0, 0, 1200, 900) {
		t.Fatalf("size %v", img.Bounds())
	}
	if got := img.RGBAAt(600, 800); got != (color.RGBA{0, 255, 0, 255}) {
		t.Errorf("the page's picture is not drawn: %v", got)
	}
	if got := img.RGBAAt(5, 5); got != (color.RGBA{255, 255, 255, 255}) {
		t.Errorf("the page background is %v", got)
	}
	for name, bad := range map[string][]byte{"missing": nil, "damaged": []byte("not a picture")} {
		img, err := Draw(d, "Site", bad)
		if err != nil {
			t.Fatalf("%s picture: %v", name, err)
		}
		if got := img.RGBAAt(5, 890); got != (color.RGBA{0xaa, 0x33, 0, 255}) {
			t.Errorf("%s picture: the brand band is %v", name, got)
		}
	}
}

// An empty design, a page in a script the fonts lack and very long words must
// all still give a picture.
func TestDrawsAwkwardDesigns(t *testing.T) {
	if _, err := Draw(&design.Document{}, "", nil); err != nil {
		t.Error(err)
	}
	d := sample()
	for _, words := range []string{"مرحبا بكم في موقعنا", string(bytes.Repeat([]byte("long"), 200)), ""} {
		d.Pages[0].Nodes[0].Children[1].Props["text"] = words
		d.Pages[0].Nodes[0].Children[3].Props["text"] = words
		if _, err := Draw(d, words, nil); err != nil {
			t.Errorf("%.20q: %v", words, err)
		}
	}
}

func TestReadableKeepsWordsVisible(t *testing.T) {
	white, pale, dark := color.RGBA{255, 255, 255, 255}, color.RGBA{250, 240, 200, 255}, color.RGBA{20, 20, 60, 255}
	if readable(white, dark) != dark {
		t.Error("a readable colour was replaced")
	}
	for _, background := range []color.RGBA{white, pale, dark, {128, 128, 128, 255}} {
		if got := contrast(background, readable(background, background)); got < 4.5 {
			t.Errorf("contrast on %v is %.1f", background, got)
		}
	}
}
