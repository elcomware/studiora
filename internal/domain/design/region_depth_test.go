package design

import (
	"strings"
	"testing"
)

// s5 returns the simple starter with every S5 field set: website settings,
// an overlaid header with a gradient and texture, a fixed body background
// with a video, and a full-height sidebar.
func s5(t *testing.T) Document {
	d := s4(t)
	d.Site = &Site{
		Language:  "fr-CA",
		Direction: "rtl",
		Icon:      "assets/icon.svg",
		Thumbnail: "assets/screenshot.png",
		CustomCSS: ".promo { color: red; }",
		CustomJS:  "console.log('hi');",
	}
	color := d.Tokens.Colors[0].Slug
	for i := range d.Parts {
		if d.Parts[i].Area == AreaHeader {
			d.Parts[i].Overlay = true
			d.Parts[i].Nodes[0].Props = map[string]string{
				"gradientFrom": color, "gradientTo": color, "gradientAngle": "135",
				"texture": "dots", "textureTone": "light", "backgroundVideo": "assets/clouds.webm",
			}
		}
	}
	d.Tokens.Body = map[string]string{"backgroundAttachment": "fixed", "backgroundVideo": "https://example.com/sea.mp4"}
	for i := range d.Templates {
		if d.Templates[i].Sidebar != nil {
			d.Templates[i].Sidebar.Height = "full"
		}
	}
	return d
}

func TestS5DocumentIsValid(t *testing.T) {
	if got := issues(t, s5(t)); len(got) != 0 {
		t.Fatalf("valid S5 document refused: %v", got)
	}
}

func TestS5Refusals(t *testing.T) {
	header := func(d *Document) *Part {
		for i := range d.Parts {
			if d.Parts[i].Area == AreaHeader {
				return &d.Parts[i]
			}
		}
		t.Fatal("no header")
		return nil
	}
	footer := func(d *Document) *Part {
		for i := range d.Parts {
			if d.Parts[i].Area == AreaFooter {
				return &d.Parts[i]
			}
		}
		t.Fatal("no footer")
		return nil
	}
	for _, c := range []struct {
		name string
		edit func(d *Document)
		want string
	}{
		{"language", func(d *Document) { d.Site.Language = "French" }, "language must be a tag"},
		{"direction", func(d *Document) { d.Site.Direction = "up" }, `direction must be "ltr" or "rtl"`},
		{"icon outside assets", func(d *Document) { d.Site.Icon = "https://example.com/i.png" }, "site icon must be"},
		{"icon type", func(d *Document) { d.Site.Icon = "assets/icon.gif" }, "site icon must be"},
		{"thumbnail type", func(d *Document) { d.Site.Thumbnail = "assets/shot.svg" }, "thumbnail must be"},
		{"css closes the style element", func(d *Document) { d.Site.CustomCSS = "a{}</style><script>x()</script>" }, `must not contain "</"`},
		{"css too long", func(d *Document) { d.Site.CustomCSS = strings.Repeat("a", MaxSiteCode+1) }, "custom CSS is limited"},
		{"js closes the script element", func(d *Document) { d.Site.CustomJS = "x()</SCRIPT>" }, `must not contain "</script"`},
		{"overlay footer", func(d *Document) { footer(d).Overlay = true }, "only a header part can lie over the page"},
		{"sidebar height", func(d *Document) {
			for i := range d.Templates {
				if d.Templates[i].Sidebar != nil {
					d.Templates[i].Sidebar.Height = "tall"
				}
			}
		}, `height must be "content" or "full"`},
		{"texture name", func(d *Document) { header(d).Nodes[0].Props["texture"] = "plaid" }, `"plaid" is not a valid texture`},
		{"gradient colour", func(d *Document) { header(d).Nodes[0].Props["gradientTo"] = "nope" }, `unknown colour "nope"`},
		{"angle", func(d *Document) { header(d).Nodes[0].Props["gradientAngle"] = "400" }, `gradientAngle must be whole degrees from 0 to 359`},
		{"attachment", func(d *Document) { d.Tokens.Body["backgroundAttachment"] = "local" }, `"local" is not a valid backgroundAttachment`},
		{"video type", func(d *Document) { header(d).Nodes[0].Props["backgroundVideo"] = "assets/clip.gif" }, "must be an .mp4, .webm or .ogv"},
		{"video quote", func(d *Document) { header(d).Nodes[0].Props["backgroundVideo"] = `assets/a".mp4` }, "must be an .mp4, .webm or .ogv"},
		{"video script url", func(d *Document) { header(d).Nodes[0].Props["backgroundVideo"] = "javascript:x.mp4" }, "safe URL"},
		{"video per device", func(d *Document) { header(d).Nodes[0].Props["backgroundVideo@tablet"] = "assets/a.mp4" }, "cannot differ per device"},
		{"video on a leaf", func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeHeading, Props: map[string]string{"text": "Hi", "backgroundVideo": "assets/a.mp4"}})
		}, "backgroundVideo goes on a container"},
		{"video in element defaults", func(d *Document) {
			d.Tokens.Elements = map[string]map[string]string{"button": {"backgroundVideo": "assets/a.mp4"}}
		}, "allowed only in tokens.body"},
	} {
		t.Run(c.name, func(t *testing.T) {
			d := s5(t)
			c.edit(&d)
			got := issues(t, d)
			for _, is := range got {
				if strings.Contains(is, c.want) {
					return
				}
			}
			t.Fatalf("want an issue containing %q, got %v", c.want, got)
		})
	}
}

func TestTextureAndGradientImages(t *testing.T) {
	for _, name := range TextureNames {
		img := TextureImage(name, "dark")
		if !strings.HasPrefix(img, `url("data:image/svg+xml,%3Csvg `) || !strings.HasSuffix(img, `%3C/svg%3E")`) {
			t.Errorf("%s: %s", name, img)
		}
		// The image sits inside url("…") in a CSS declaration and an HTML
		// style attribute: nothing in it may end either.
		if inner := strings.TrimSuffix(strings.TrimPrefix(img, `url("`), `")`); strings.ContainsAny(inner, "\"<>;{}\\") {
			t.Errorf("%s: unsafe character in %s", name, inner)
		}
	}
	if light := TextureImage("dots", "light"); !strings.Contains(light, "%23fff") || strings.Contains(light, "%23000") {
		t.Errorf("light tone: %s", light)
	}
	if TextureImage("plaid", "dark") != "" {
		t.Error("unknown texture should give no image")
	}
	if got := GradientImage("#000000", "#ffffff", ""); got != "linear-gradient(180deg, #000000, #ffffff)" {
		t.Errorf("gradient = %s", got)
	}
	if GradientImage("#000000", "", "90") != "" {
		t.Error("a gradient needs both colours")
	}
}

func TestTextureOpacityProtectsTheAuthoringSchema(t *testing.T) {
	for _, where := range []string{"group", "body", "element"} {
		t.Run(where, func(t *testing.T) {
			d := s5(t)
			d.Schema = HorizontalStepSchemaVersion
			switch where {
			case "group":
				d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup, Props: map[string]string{"texture": "lines", "textureOpacity@tablet": "0"}})
			case "body":
				d.Tokens.Body["textureOpacity"] = "36"
			case "element":
				d.Tokens.Elements = map[string]map[string]string{"button": {"texture": "dots", "textureOpacity": "100"}}
			}
			if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "texture opacity requires schema") {
				t.Fatalf("older design accepted new opacity without an explicit schema issue: %v", err)
			}
			saved := d.ForWrite()
			if saved.Schema != 23 || saved.PublishedDesign().Schema != 23 {
				t.Fatalf("opacity version lost: %+v", saved.Meta)
			}
			if err := saved.Validate(); err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestPatternAndScrollbarKeepDistinctVersionFloorsWithHorizontalSteps(t *testing.T) {
	d := s5(t)
	d.Site.Scrollbar = &SiteScrollbar{Thumb: d.Tokens.Colors[0].Slug, Track: d.Tokens.Colors[1].Slug}
	steps := Node{Type: NodeList, Props: map[string]string{"ordered": "true", "listSteps": "circle", "stepLayout": "horizontal"}, Children: []Node{
		{Type: NodeListItem, Props: map[string]string{"text": "First"}},
		{Type: NodeListItem, Props: map[string]string{"text": "Second"}},
	}}
	textured := Node{Type: NodeGroup, Props: map[string]string{"texture": "grid", "textureOpacity": "36"}}
	d.Pages[0].Nodes = []Node{steps, textured}
	saved := d.ForWrite()
	if saved.Schema != TextureOpacitySchemaVersion || saved.PublishedDesign().Schema != TextureOpacitySchemaVersion {
		t.Fatal("horizontal list before the texture must not lower or terminate schema discovery")
	}
	if err := saved.Validate(); err != nil {
		t.Fatal(err)
	}
	saved.Pages[0].Nodes = []Node{steps}
	if saved.ForWrite().Schema != TextureOpacitySchemaVersion || saved.PublishedDesign().Schema != SiteScrollbarSchemaVersion {
		t.Fatal("source must remain sticky while the public version follows the remaining scrollbar")
	}
	saved.Site.Scrollbar = nil
	if saved.PublishedDesign().Schema != HorizontalStepSchemaVersion {
		t.Fatal("dropping both new preferences must leave the original horizontal Steps fence")
	}
}
