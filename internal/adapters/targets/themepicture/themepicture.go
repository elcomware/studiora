// Package themepicture draws the preview picture a CMS shows in its list of
// themes. It reads the design (its colours, menu, first words and first
// picture), so an exported theme never arrives without one, and it needs no
// browser, so a target's Compile stays pure.
//
// The picture is a faithful sketch of the home page, not a screenshot: a
// person who wants an exact one sets their own in Website settings.
package themepicture

import (
	"bytes"
	"image"
	"image/color"
	_ "image/jpeg" // read JPEG pictures
	_ "image/png"  // read PNG pictures
	"path"
	"strconv"
	"strings"

	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp" // read WebP pictures

	"studiora/internal/domain/design"
)

// Width and Height are the size WordPress recommends (4:3, for sharp screens).
const (
	Width  = 1200
	Height = 900

	margin       = 72
	headerHeight = 100
	// maxPixels bounds the memory one decoded picture can take.
	maxPixels = 24_000_000
)

// story is what the home page says first, in reading order.
type story struct {
	title    string // the headline
	titleOn  string // its colour, when it names one
	lead     string
	button   string
	more     []string // the headings after the first
	picture  string   // asset name
	behind   bool     // the picture lies behind the words
	backdrop string   // the first section's background colour
}

// PictureName is the design's picture the drawing uses, or "". Applications
// supply its bytes, because targets never read storage themselves.
func PictureName(d *design.Document) string { return read(d).picture }

func read(d *design.Document) story {
	var s story
	home, ok := d.Home()
	if !ok {
		return s
	}
	take := func(ref string, behind bool) {
		name, local := strings.CutPrefix(ref, design.AssetPrefix)
		if s.picture != "" || !local {
			return
		}
		switch strings.ToLower(path.Ext(name)) {
		case ".jpg", ".jpeg", ".png", ".webp":
			s.picture, s.behind = name, behind
		}
	}
	var walk func(nodes []design.Node)
	walk = func(nodes []design.Node) {
		for _, n := range nodes {
			if s.backdrop == "" && s.title == "" {
				s.backdrop = n.Prop("background")
			}
			// Only the opening section's picture can lie behind the headline.
			take(n.Prop("backgroundImage"), s.title == "")
			words := strings.Join(strings.Fields(n.Prop("text")), " ")
			switch n.Type {
			case design.NodeHeading:
				if s.title == "" {
					s.title, s.titleOn = words, n.Prop("color")
				} else if words != "" && len(s.more) < 3 {
					s.more = append(s.more, words)
				}
			case design.NodeParagraph:
				// Short lines above a headline are labels, not the lead.
				if s.lead == "" && s.title != "" {
					s.lead = words
				}
			case design.NodeButton:
				if s.button == "" {
					s.button = words
				}
			case design.NodeImage:
				take(n.Prop("src"), false)
			case design.NodeVideo:
				take(n.Prop("poster"), false)
			}
			walk(n.Children)
		}
	}
	walk(home.Nodes)
	return s
}

// Draw returns the picture. siteTitle is the name visitors see; picture holds
// the bytes of PictureName and may be nil.
func Draw(d *design.Document, siteTitle string, picture []byte) (*image.RGBA, error) {
	set, err := loadFonts()
	if err != nil {
		return nil, err
	}
	s := read(d)
	c := &canvas{RGBA: image.NewRGBA(image.Rect(0, 0, Width, Height))}
	paper := colour(d.Tokens, d.Tokens.Base.Background, color.RGBA{255, 255, 255, 255})
	ink := readable(paper, colour(d.Tokens, d.Tokens.Base.Text, color.RGBA{17, 17, 17, 255}))
	stage := colour(d.Tokens, s.backdrop, paper)
	c.box(c.Bounds(), paper)

	photo := decode(picture)
	overlay := s.behind && photo != nil && headerOverlaps(d)
	top := headerHeight
	if overlay {
		top = 0
	}
	c.box(image.Rect(0, top, Width, Height), stage)

	body, heading := set.sans, set.sansStrong
	if serif(d.Tokens, d.Tokens.Base.Font) {
		body, heading = set.serif, set.serifStrong
	}
	if f := d.Tokens.Base.HeadingFont; f != "" {
		if heading = set.sansStrong; serif(d.Tokens, f) {
			heading = set.serif
		}
	}
	title := s.title
	if title == "" {
		title = siteTitle
	}
	words := readable(stage, colour(d.Tokens, s.titleOn, ink))
	soft := mix(readable(stage, ink), stage, .25)
	accent := buttonColour(d.Tokens, ink)
	headerInk := ink

	switch {
	case photo != nil && s.behind:
		area := image.Rect(0, top, Width, Height)
		c.cover(area, photo)
		c.shade(area)
		white := color.RGBA{255, 255, 255, 255}
		if overlay {
			headerInk = white
		}
		lines := heading.wrap(title, 78, 900, 3)
		y := Height - margin - 92 - len(lines)*88
		if s.button == "" {
			y += 70
		}
		if s.lead != "" {
			y -= 84
		}
		y = c.lines(heading, lines, 78, 88, margin, y, white)
		if s.lead != "" {
			y = c.lines(body, body.wrap(s.lead, 26, 760, 2), 26, 38, margin, y+14, white)
		}
		c.button(body, s.button, margin, y+22, accent)
	case photo != nil:
		lines := heading.wrap(title, 68, 700, 3)
		end := c.lines(heading, lines, 68, 78, margin, headerHeight+52, words)
		if s.lead != "" {
			c.lines(body, body.wrap(s.lead, 22, 300, 4), 22, 33, 828, headerHeight+64, soft)
		}
		c.button(body, s.button, 828, max(end-56, headerHeight+212), accent)
		area := image.Rect(margin, max(end, headerHeight+268)+40, Width-margin, Height)
		c.cover(area, photo)
	default:
		y := c.lines(heading, heading.wrap(title, 84, 1000, 3), 84, 94, margin, headerHeight+110, words)
		if s.lead != "" {
			y = c.lines(body, body.wrap(s.lead, 28, 780, 3), 28, 42, margin, y+20, soft)
		}
		c.button(body, s.button, margin, y+30, accent)
		c.cards(heading, s.more, accent)
	}

	c.header(d, set, body, siteTitle, headerInk)
	return c.RGBA, nil
}

// header writes the site's name and the main menu's first entries.
func (c *canvas) header(d *design.Document, set *fontSet, body *face, siteTitle string, ink color.RGBA) {
	name := body
	if body == set.sans {
		name = set.sansStrong
	}
	const baseline = 40
	nameEnd := margin + c.text(name, siteTitle, 28, margin, baseline-4, ink)
	labels := mainMenu(d)
	x := Width - margin
	for i := len(labels) - 1; i >= 0; i-- {
		x -= body.width(labels[i], 20)
		if x < nameEnd+48 {
			break
		}
		c.text(body, labels[i], 20, x, baseline+3, ink)
		x -= 34
	}
}

func mainMenu(d *design.Document) []string {
	var ref string
	var find func([]design.Node)
	find = func(nodes []design.Node) {
		for _, n := range nodes {
			if ref == "" && n.Type == design.NodeMenu {
				ref = n.Prop("menu")
			}
			find(n.Children)
		}
	}
	for _, p := range d.Parts {
		if p.Area == design.AreaHeader {
			find(p.Nodes)
		}
	}
	menu, ok := d.Menu(ref)
	if !ok {
		return nil
	}
	var out []string
	for _, item := range menu.Items {
		if len(out) == 5 {
			break
		}
		out = append(out, item.Label)
	}
	return out
}

func headerOverlaps(d *design.Document) bool {
	for _, p := range d.Parts {
		if p.Area == design.AreaHeader && p.Overlay {
			return true
		}
	}
	return false
}

func decode(data []byte) image.Image {
	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || cfg.Width < 1 || cfg.Height < 1 || cfg.Width > maxPixels/cfg.Height {
		return nil
	}
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil
	}
	return img
}

// serif reports a font whose fallback list ends in the serif family.
func serif(t design.Tokens, slug string) bool {
	f, _ := t.Font(slug)
	families := strings.Split(f.Stack, ",")
	return strings.TrimSpace(families[len(families)-1]) == "serif"
}

// colour reads a palette slug or a plain hex value.
func colour(t design.Tokens, ref string, fallback color.RGBA) color.RGBA {
	if c, ok := t.Color(ref); ok {
		ref = c.Value
	}
	if len(ref) != 7 || ref[0] != '#' {
		return fallback
	}
	n, err := strconv.ParseUint(ref[1:], 16, 32)
	if err != nil {
		return fallback
	}
	return color.RGBA{uint8(n >> 16), uint8(n >> 8), uint8(n), 255}
}

func buttonColour(t design.Tokens, ink color.RGBA) color.RGBA {
	return colour(t, t.Elements["button"]["background"], ink)
}

// readable keeps the wanted colour when it stands out from the background,
// and otherwise takes black or white.
func readable(background, wanted color.RGBA) color.RGBA {
	if contrast(background, wanted) >= 4.5 {
		return wanted
	}
	black, white := color.RGBA{17, 17, 17, 255}, color.RGBA{255, 255, 255, 255}
	if contrast(background, black) >= contrast(background, white) {
		return black
	}
	return white
}

func contrast(a, b color.RGBA) float64 {
	return design.ContrastRatio(hex(a), hex(b))
}

func hex(c color.RGBA) string {
	const digits = "0123456789abcdef"
	out := []byte{'#'}
	for _, v := range []uint8{c.R, c.G, c.B} {
		out = append(out, digits[v>>4], digits[v&15])
	}
	return string(out)
}

func mix(a, b color.RGBA, share float64) color.RGBA {
	part := func(x, y uint8) uint8 { return uint8(float64(x)*(1-share) + float64(y)*share + .5) }
	return color.RGBA{part(a.R, b.R), part(a.G, b.G), part(a.B, b.B), 255}
}

// cover fills the area with the middle of a picture, cropped to its shape.
func (c *canvas) cover(area image.Rectangle, src image.Image) {
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	if w*area.Dy() > h*area.Dx() {
		w = max(1, h*area.Dx()/area.Dy())
	} else {
		h = max(1, w*area.Dy()/area.Dx())
	}
	x, y := b.Min.X+(b.Dx()-w)/2, b.Min.Y+(b.Dy()-h)/2
	draw.BiLinear.Scale(c.RGBA, area, src, image.Rect(x, y, x+w, y+h), draw.Over, nil)
}
