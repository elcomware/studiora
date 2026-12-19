package design

import (
	"math"
	"strconv"
)

// SiteScrollbar colours are palette references for the public viewport.
// An unset colour or inadequate contrast retains the platform default.
type SiteScrollbar struct {
	Thumb string `json:"thumb,omitempty"`
	Track string `json:"track,omitempty"`
}

func (d Document) ScrollbarColours() (thumb, track string, ok bool) {
	if d.Site == nil || d.Site.Scrollbar == nil {
		return "", "", false
	}
	for _, c := range d.Tokens.Colors {
		if c.Slug == d.Site.Scrollbar.Thumb {
			thumb = c.Value
		}
		if c.Slug == d.Site.Scrollbar.Track {
			track = c.Value
		}
	}
	if !hexRe.MatchString(thumb) || !hexRe.MatchString(track) {
		return "", "", false
	}
	a, b := scrollbarLuminance(thumb), scrollbarLuminance(track)
	if (math.Max(a, b)+0.05)/(math.Min(a, b)+0.05) < 3 {
		return "", "", false
	}
	return thumb, track, true
}

func scrollbarLuminance(hex string) float64 {
	var l float64
	for i, weight := range [...]float64{0.2126, 0.7152, 0.0722} {
		n, _ := strconv.ParseUint(hex[1+i*2:3+i*2], 16, 8)
		channel := float64(n) / 255
		if channel <= 0.04045 {
			l += weight * channel / 12.92
		} else {
			l += weight * math.Pow((channel+0.055)/1.055, 2.4)
		}
	}
	return l
}
