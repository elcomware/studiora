package consent

import (
	"html"
	"net/url"
	"strconv"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestMap(t *testing.T) {
	n := design.Node{Type: design.NodeMap, Props: map[string]string{
		"lat": "51.5074", "lng": "-0.1278", "label": "The bakery", "height": "320px",
	}}
	embed, issue := ForNode(n)
	if issue != "" {
		t.Fatal(issue)
	}
	link, err := url.Parse(embed.link)
	if err != nil {
		t.Fatal(err)
	}
	if link.Host != "www.openstreetmap.org" || link.Fragment != "map=15/51.5074/-0.1278" ||
		link.Query().Get("mlat") != "51.5074" || link.Query().Get("mlon") != "-0.1278" {
		t.Errorf("map link = %s", link)
	}
	frame, err := url.Parse(embed.frame)
	if err != nil {
		t.Fatal(err)
	}
	if frame.Host != link.Host || frame.Path != "/export/embed.html" ||
		frame.Query().Get("marker") != "51.5074,-0.1278" || frame.Query().Get("layer") != "mapnik" {
		t.Errorf("map frame = %s", frame)
	}
	bounds := strings.Split(frame.Query().Get("bbox"), ",")
	if len(bounds) != 4 {
		t.Fatalf("map bounds = %q", bounds)
	}
	for i, center := range []float64{-0.1278, 51.5074, -0.1278, 51.5074} {
		bound, err := strconv.ParseFloat(bounds[i], 64)
		if err != nil || ((bound < center) != (i < 2)) {
			t.Errorf("bbox component %d = %q, center %g", i, bounds[i], center)
		}
	}
	n.Props["lat"] = "NaN"
	if _, issue = ForNode(n); issue != "lat" {
		t.Errorf("nonfinite latitude issue = %q", issue)
	}
	n.Props["lat"], n.Props["lng"] = "0", "NaN"
	if _, issue = ForNode(n); issue != "lng" {
		t.Errorf("nonfinite longitude issue = %q", issue)
	}
}

func TestMapHasUsableBoundsAtPoles(t *testing.T) {
	for _, lat := range []string{"-90", "90"} {
		n := design.Node{Type: design.NodeMap, Props: map[string]string{
			"lat": lat, "lng": "180", "label": "Pole", "zoom": "19",
		}}
		embed, issue := ForNode(n)
		if issue != "" {
			t.Fatal(issue)
		}
		frame, err := url.Parse(embed.frame)
		if err != nil {
			t.Fatal(err)
		}
		bounds := strings.Split(frame.Query().Get("bbox"), ",")
		if len(bounds) != 4 || bounds[1] == bounds[3] || bounds[0] == bounds[2] {
			t.Errorf("zero map viewport at %s: %q", lat, bounds)
		}
		if frame.Query().Get("marker") != lat+",180" {
			t.Errorf("map marker moved from %s,180", lat)
		}
	}
}

func TestVideoEmbeds(t *testing.T) {
	for _, tc := range []struct {
		provider, video, link, frame string
	}{
		{"youtube", "dQw4w9WgXcQ", "https://www.youtube.com/watch?t=30s&v=dQw4w9WgXcQ",
			"https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&start=30"},
		{"vimeo", "76979871", "https://vimeo.com/76979871#t=30s",
			"https://player.vimeo.com/video/76979871?autoplay=1&dnt=1#t=30s"},
	} {
		t.Run(tc.provider, func(t *testing.T) {
			embed, issue := ForNode(design.Node{Type: design.NodeEmbed, Props: map[string]string{
				"provider": tc.provider, "video": tc.video, "title": "Bread & butter", "start": "30", "ratio": "4:3",
			}})
			if issue != "" || embed.link != tc.link || embed.frame != tc.frame {
				t.Fatalf("issue %q, link %q, frame %q", issue, embed.link, embed.frame)
			}
			canvas := embed.Markup("authored", "bread-video", "page:home/2", false)
			for _, want := range []string{`id="bread-video"`, `data-studiora="page:home/2"`,
				"studiora-ratio-4-3", "authored", `aria-label="Bread &amp; butter"`, html.EscapeString(tc.link)} {
				if !strings.Contains(canvas, want) {
					t.Errorf("canvas missing %s in %s", want, canvas)
				}
			}
			for _, forbidden := range []string{"<iframe", "<script", "<button", tc.frame, "data-studiora-consent-url"} {
				if strings.Contains(canvas, forbidden) {
					t.Errorf("canvas contains %q", forbidden)
				}
			}
			site := embed.Markup("", "bread-video", "", true)
			for _, want := range []string{`data-studiora-consent-url="` + html.EscapeString(tc.frame),
				`type="button"`, "data-studiora-consent-button", "data-studiora-consent-link"} {
				if !strings.Contains(site, want) {
					t.Errorf("site missing %s in %s", want, site)
				}
			}
			if strings.Contains(site, "<iframe") || strings.Contains(site, "<script") {
				t.Errorf("site contains active media before consent: %s", site)
			}
		})
	}
}

func TestRatioClasses(t *testing.T) {
	for ratio, name := range map[string]string{
		"": "", "4:3": "studiora-ratio-4-3", "16:9": "studiora-ratio-16-9",
		"1:1": "studiora-ratio-1-1", "9:16": "studiora-ratio-9-16", "unrecognized": "",
	} {
		if got := RatioClass(ratio); got != name {
			t.Errorf("RatioClass(%q) = %q, want %q", ratio, got, name)
		}
	}
}

func TestActivatedPanelKeepsAnInFlowBox(t *testing.T) {
	if !strings.Contains(CSS, ".studiora-consent-panel.is-loaded > .studiora-consent-placeholder { visibility: hidden; }") {
		t.Error("an activated panel needs the placeholder box to retain its size")
	}
	if !strings.Contains(JS, "panel.append(frame)") || strings.Contains(JS, "panel.replaceChildren(frame)") {
		t.Error("loading a frame must leave the placeholder in the panel")
	}
}
