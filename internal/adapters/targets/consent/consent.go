// Package consent renders the same inert map and video placeholders in
// exported sites and in the canvas. Only an exported site ships the script.
package consent

import (
	"fmt"
	"html"
	"math"
	"net/url"
	"strconv"
	"strings"

	"studiora/internal/domain/design"
)

const Script = "studiora-consent.js"

type Embed struct {
	label, link, linkText, frame, action, ratio, height string
}

// ForNode builds a map or video placeholder. A nonempty second return
// value names a property that prevents generating a destination.
func ForNode(n design.Node) (Embed, string) {
	if n.Type == design.NodeMap {
		return mapEmbed(n)
	}
	e := Embed{label: n.Prop("title"), action: "Play video", ratio: n.Prop("ratio")}
	if e.ratio == "" {
		e.ratio = "16:9"
	}
	video, start := n.Prop("video"), n.Prop("start")
	switch n.Prop("provider") {
	case "youtube":
		link := url.Values{"v": {video}}
		frame := url.Values{"autoplay": {"1"}}
		if start != "" {
			link.Set("t", start+"s")
			frame.Set("start", start)
		}
		e.link = "https://www.youtube.com/watch?" + link.Encode()
		e.frame = "https://www.youtube-nocookie.com/embed/" + url.PathEscape(video) + "?" + frame.Encode()
		e.linkText = "Watch on YouTube"
	case "vimeo":
		e.link = "https://vimeo.com/" + url.PathEscape(video)
		e.frame = "https://player.vimeo.com/video/" + url.PathEscape(video) + "?autoplay=1&dnt=1"
		e.linkText = "Watch on Vimeo"
		if start != "" {
			e.link += "#t=" + start + "s"
			e.frame += "#t=" + start + "s"
		}
	default:
		return Embed{}, "provider"
	}
	return e, ""
}

func mapEmbed(n design.Node) (Embed, string) {
	lat, err := strconv.ParseFloat(n.Prop("lat"), 64)
	if err != nil || math.IsNaN(lat) || lat < -90 || lat > 90 {
		return Embed{}, "lat"
	}
	lng, err := strconv.ParseFloat(n.Prop("lng"), 64)
	if err != nil || math.IsNaN(lng) || lng < -180 || lng > 180 {
		return Embed{}, "lng"
	}
	zoom := 15
	if value := n.Prop("zoom"); value != "" {
		zoom, err = strconv.Atoi(value)
		if err != nil || zoom < 1 || zoom > 19 {
			return Embed{}, "zoom"
		}
	}
	latText, lngText := decimal(lat), decimal(lng)
	link := url.Values{"mlat": {latText}, "mlon": {lngText}}
	// The share embed takes bounds instead of a zoom. Use a 480×320
	// window in the slippy map's 256px tiles and fit it within the Web
	// Mercator viewport. The link and marker keep the authored coordinates.
	const maxMercatorLatitude = 85.0511287798066
	center := max(-maxMercatorLatitude, min(maxMercatorLatitude, lat))
	longitudeSpan := 360 * 240 / math.Ldexp(256, zoom)
	latitudeSpan := longitudeSpan * (160.0 / 240) * math.Cos(center*math.Pi/180)
	bounds := []string{
		decimal(max(-180, lng-longitudeSpan)), decimal(max(-maxMercatorLatitude, center-latitudeSpan)),
		decimal(min(180, lng+longitudeSpan)), decimal(min(maxMercatorLatitude, center+latitudeSpan)),
	}
	frame := url.Values{"bbox": {strings.Join(bounds, ",")}, "layer": {"mapnik"}, "marker": {latText + "," + lngText}}
	const origin = "https://www.openstreetmap.org"
	height := n.Prop("height")
	if height == "" {
		height = "18rem"
	}
	return Embed{
		label: n.Prop("label"), height: height,
		link:  fmt.Sprintf("%s/?%s#map=%d/%s/%s", origin, link.Encode(), zoom, latText, lngText),
		frame: origin + "/export/embed.html?" + frame.Encode(), linkText: "Open in OpenStreetMap", action: "Load map",
	}, ""
}

func decimal(n float64) string {
	return strconv.FormatFloat(n, 'f', -1, 64)
}

// RatioClass attaches an explicit aspect ratio while leaving an unset
// standalone video at its intrinsic size.
func RatioClass(ratio string) string {
	switch ratio {
	case "16:9", "4:3", "1:1", "9:16":
		return "studiora-ratio-" + strings.ReplaceAll(ratio, ":", "-")
	default:
		return ""
	}
}

// Markup has no active frame or external resource. The same-origin script
// can reveal its button and load the inert destination after activation.
func (e Embed) Markup(className, anchor, selection string, interactive bool) string {
	esc := html.EscapeString
	var b strings.Builder
	classes := strings.Join(strings.Fields("studiora-consent "+RatioClass(e.ratio)+" "+className), " ")
	fmt.Fprintf(&b, `<div class="%s" role="group" aria-label="%s"`, esc(classes), esc(e.label))
	if anchor != "" {
		fmt.Fprintf(&b, ` id="%s"`, esc(anchor))
	}
	if selection != "" {
		fmt.Fprintf(&b, ` data-studiora="%s"`, esc(selection))
	}
	if e.height != "" {
		fmt.Fprintf(&b, ` style="--studiora-map-height: %s"`, esc(e.height))
	}
	if interactive {
		fmt.Fprintf(&b, ` data-studiora-consent-url="%s"`, esc(e.frame))
		if e.ratio != "" {
			b.WriteString(" data-studiora-consent-video")
		}
	}
	fmt.Fprintf(&b, `><div class="studiora-consent-panel"><div class="studiora-consent-placeholder"><strong>%s</strong>`, esc(e.label))
	if interactive {
		fmt.Fprintf(&b, `<button type="button" data-studiora-consent-button hidden aria-label="%s: %s">%s</button>`,
			esc(e.action), esc(e.label), esc(e.action))
	}
	fmt.Fprintf(&b, `</div></div><a data-studiora-consent-link href="%s" target="_blank" rel="noopener noreferrer">%s</a></div>`,
		esc(e.link), esc(e.linkText))
	return b.String()
}

func Uses(d *design.Document) bool {
	return anyNode(d, func(n design.Node) bool {
		return n.Type == design.NodeMap || n.Type == design.NodeEmbed
	})
}

func UsesRatio(d *design.Document) bool {
	return anyNode(d, func(n design.Node) bool {
		return n.Type == design.NodeVideo && n.Prop("ratio") != ""
	})
}

func anyNode(d *design.Document, match func(design.Node) bool) bool {
	var walk func([]design.Node) bool
	walk = func(nodes []design.Node) bool {
		for _, n := range nodes {
			if match(n) || walk(n.Children) {
				return true
			}
		}
		return false
	}
	for _, part := range d.Parts {
		if walk(part.Nodes) {
			return true
		}
	}
	for _, template := range d.Templates {
		if walk(template.Nodes) {
			return true
		}
	}
	for _, page := range d.Pages {
		if walk(page.Nodes) {
			return true
		}
	}
	return false
}

const CSS = `.studiora-consent-panel {
  position: relative; display: grid; place-items: center; text-align: center;
  min-height: var(--studiora-map-height, 0px);
  background: color-mix(in srgb, currentColor 6%, transparent);
}
.studiora-consent-placeholder { display: grid; justify-items: center; gap: .75rem; padding: 1rem; }
.studiora-consent-panel.is-loaded > .studiora-consent-placeholder { visibility: hidden; }
.studiora-consent button { font: inherit; color: inherit; background: transparent; border: 1px solid currentColor; border-radius: .25em; padding: .4em .8em; cursor: pointer; }
.studiora-consent button[hidden] { display: none; }
.studiora-consent a { display: inline-block; margin-block-start: .5rem; }
.studiora-consent iframe { position: absolute; inset: 0; border: 0; width: 100%; height: 100%; }
.studiora-ratio-16-9 > :is(video, .studiora-consent-panel) { aspect-ratio: 16 / 9; }
.studiora-ratio-4-3 > :is(video, .studiora-consent-panel) { aspect-ratio: 4 / 3; }
.studiora-ratio-1-1 > :is(video, .studiora-consent-panel) { aspect-ratio: 1 / 1; }
.studiora-ratio-9-16 > :is(video, .studiora-consent-panel) { aspect-ratio: 9 / 16; }
figure:is(.studiora-ratio-16-9, .studiora-ratio-4-3, .studiora-ratio-1-1, .studiora-ratio-9-16) > video {
  display: block; width: 100%; height: auto; object-fit: contain;
}
`

const JS = `(() => {
  "use strict";
  for (const holder of document.querySelectorAll("[data-studiora-consent-url]")) {
    const panel = holder.querySelector(".studiora-consent-panel");
    const button = holder.querySelector("[data-studiora-consent-button]");
    if (!panel || !button) continue;
    button.addEventListener("click", (event) => {
      if (!event.isTrusted || panel.classList.contains("is-loaded")) return;
      const frame = document.createElement("iframe");
      frame.title = holder.getAttribute("aria-label");
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      if (holder.hasAttribute("data-studiora-consent-video")) {
        frame.allow = "autoplay; fullscreen; picture-in-picture";
        frame.allowFullscreen = true;
      }
      frame.src = holder.dataset.studioraConsentUrl;
      panel.classList.add("is-loaded");
      panel.append(frame);
      frame.focus();
    });
    button.hidden = false;
  }
})();
`
