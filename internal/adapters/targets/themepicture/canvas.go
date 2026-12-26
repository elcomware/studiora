package themepicture

import (
	"embed"
	"image"
	"image/color"
	"math"
	"strings"
	"sync"

	"golang.org/x/image/draw"
	"golang.org/x/image/font"
	"golang.org/x/image/font/opentype"
	"golang.org/x/image/math/fixed"
)

// Two open fonts stand in for the design's own: web fonts are compressed in a
// format only browsers read. Licences are beside them.
//
//go:embed fonts/*.ttf
var fontFiles embed.FS

type face struct{ font *opentype.Font }

type fontSet struct{ sans, sansStrong, serif, serifStrong *face }

var loadFonts = sync.OnceValues(func() (*fontSet, error) {
	set := &fontSet{}
	for _, f := range []struct {
		name string
		to   **face
	}{{"inter-400", &set.sans}, {"inter-600", &set.sansStrong}, {"gelasio-400", &set.serif}, {"gelasio-600", &set.serifStrong}} {
		data, err := fontFiles.ReadFile("fonts/" + f.name + ".ttf")
		if err != nil {
			return nil, err
		}
		parsed, err := opentype.Parse(data)
		if err != nil {
			return nil, err
		}
		*f.to = &face{parsed}
	}
	return set, nil
})

func (f *face) at(size int) font.Face {
	// The options are constant, so the only error (an invalid size) cannot occur.
	out, _ := opentype.NewFace(f.font, &opentype.FaceOptions{Size: float64(size), DPI: 72, Hinting: font.HintingNone})
	return out
}

// writes reports whether the font has every letter of a text. Scripts it lacks
// are drawn as bars rather than as empty boxes.
func (f *face) writes(text string) bool {
	for _, r := range text {
		if i, err := f.font.GlyphIndex(nil, r); err != nil || i == 0 {
			return false
		}
	}
	return true
}

func (f *face) width(text string, size int) int {
	if !f.writes(text) {
		return len([]rune(text)) * size / 2
	}
	return font.MeasureString(f.at(size), text).Ceil()
}

// wrap breaks a text into at most limit lines, ending a cut one with "…".
func (f *face) wrap(text string, size, width, limit int) []string {
	var lines []string
	line := ""
	words := strings.Fields(text)
	for i, word := range words {
		next := strings.TrimSpace(line + " " + word)
		if line == "" || f.width(next, size) <= width {
			line = next
			continue
		}
		if len(lines) == limit-1 {
			for line != "" && f.width(line+"…", size) > width {
				line = strings.TrimSpace(line[:max(0, strings.LastIndex(line, " "))])
			}
			return append(lines, strings.TrimRight(line, ",;:.")+"…")
		}
		lines, line = append(lines, line), words[i]
	}
	if line != "" {
		lines = append(lines, line)
	}
	return lines
}

type canvas struct{ *image.RGBA }

func (c *canvas) box(r image.Rectangle, fill color.RGBA) {
	draw.Draw(c.RGBA, r, image.NewUniform(fill), image.Point{}, draw.Src)
}

// rounded fills a rectangle with soft corners.
func (c *canvas) rounded(r image.Rectangle, radius float64, fill color.RGBA) {
	mask := image.NewAlpha(r)
	for y := r.Min.Y; y < r.Max.Y; y++ {
		for x := r.Min.X; x < r.Max.X; x++ {
			dx := math.Max(0, math.Max(float64(r.Min.X)+radius-float64(x)-.5, float64(x)+.5-float64(r.Max.X)+radius))
			dy := math.Max(0, math.Max(float64(r.Min.Y)+radius-float64(y)-.5, float64(y)+.5-float64(r.Max.Y)+radius))
			cover := math.Min(1, math.Max(0, radius-math.Hypot(dx, dy)+.5))
			mask.SetAlpha(x, y, color.Alpha{A: uint8(cover * 255)})
		}
	}
	draw.DrawMask(c.RGBA, r, image.NewUniform(fill), image.Point{}, mask, r.Min, draw.Over)
}

// shade darkens a picture so that white words on it stay readable: a little at
// the top, where the menu is, and most at the bottom.
func (c *canvas) shade(area image.Rectangle) {
	for y := area.Min.Y; y < area.Max.Y; y++ {
		at := float64(y-area.Min.Y) / float64(area.Dy())
		alpha := .38 + .34*at
		draw.Draw(c.RGBA, image.Rect(area.Min.X, y, area.Max.X, y+1),
			image.NewUniform(color.NRGBA{12, 14, 16, uint8(alpha * 255)}), image.Point{}, draw.Over)
	}
}

// text draws one line with its top at y and returns its width.
func (c *canvas) text(f *face, text string, size, x, y int, ink color.RGBA) int {
	width := f.width(text, size)
	if !f.writes(text) {
		c.rounded(image.Rect(x, y+size/4, x+width, y+size), float64(size)/8, ink)
		return width
	}
	d := font.Drawer{Dst: c.RGBA, Src: image.NewUniform(ink), Face: f.at(size), Dot: fixed.P(x, y+size)}
	d.DrawString(text)
	return width
}

// lines draws wrapped lines and returns the position after the last.
func (c *canvas) lines(f *face, lines []string, size, leading, x, y int, ink color.RGBA) int {
	for _, line := range lines {
		c.text(f, line, size, x, y, ink)
		y += leading
	}
	return y
}

func (c *canvas) button(f *face, label string, x, y int, fill color.RGBA) {
	if label == "" {
		return
	}
	width := min(f.width(label, 21)+56, Width-margin-x)
	label = f.wrap(label, 21, width-56, 1)[0]
	c.rounded(image.Rect(x, y, x+width, y+56), 6, fill)
	c.text(f, label, 21, x+28, y+15, readable(fill, color.RGBA{255, 255, 255, 255}))
}

// cards is a band in the accent colour with what a home page without pictures
// speaks of next.
func (c *canvas) cards(f *face, titles []string, accent color.RGBA) {
	top := Height - 210
	c.box(image.Rect(0, top, Width, Height), accent)
	ink := readable(accent, color.RGBA{255, 255, 255, 255})
	if len(titles) == 0 {
		return
	}
	const gap = 40
	width := (Width - 2*margin - gap*(len(titles)-1)) / len(titles)
	for i, title := range titles {
		x := margin + i*(width+gap)
		c.box(image.Rect(x, top+44, x+width, top+46), mix(ink, accent, .55))
		c.lines(f, f.wrap(title, 28, width, 3), 28, 36, x, top+64, ink)
	}
}
