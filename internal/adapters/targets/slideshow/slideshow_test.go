package slideshow

import (
	"slices"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestClassesCarryEveryOption(t *testing.T) {
	n := design.Node{Type: design.NodeSlideshow, Props: map[string]string{
		"transition": "fade", "autoplay": "true", "interval": "8", "arrows": "hide", "dots": "hide"}}
	want := []string{"studiora-slideshow", "has-fade", "has-autoplay", "interval-8", "hide-arrows", "hide-dots"}
	if got := Classes(n); !slices.Equal(got, want) {
		t.Errorf("got %v", got)
	}
	if got := Classes(design.Node{Type: design.NodeSlideshow}); !slices.Equal(got, []string{"studiora-slideshow"}) {
		t.Errorf("defaults: %v", got)
	}
	if Interval(design.Node{Props: map[string]string{"interval": "99"}}) != 5 {
		t.Error("an out-of-range interval falls back to 5")
	}
}

func TestMotionRespectsReducedMotion(t *testing.T) {
	if !strings.Contains(JS, "prefers-reduced-motion") || !strings.Contains(CSS, "prefers-reduced-motion") {
		t.Error("autoplay and transitions must respect prefers-reduced-motion")
	}
	if !strings.Contains(CSS, "scroll-snap-type: x mandatory") {
		t.Error("without script, slides must stay reachable (scroll-snap)")
	}
}

// TestAutoplayWaitsForTheReader pins ADR 0013's promise in the script: the
// timer runs only when the slideshow is neither hovered nor focused, a
// click on a control does not restart it, and focus moving inside does
// not count as leaving.
func TestAutoplayWaitsForTheReader(t *testing.T) {
	for _, want := range []string{
		"if (hovered || focused) return;",
		`show.addEventListener("mouseenter", function () { hovered = true; stop(); });`,
		`show.addEventListener("focusin", function () { focused = true; stop(); });`,
		"if (e.relatedTarget && show.contains(e.relatedTarget)) return;",
	} {
		if !strings.Contains(JS, want) {
			t.Errorf("JS lacks %q", want)
		}
	}
}

func TestStripAndArrowsAreAccessible(t *testing.T) {
	for _, want := range []string{
		"track.tabIndex = 0",
		`e.key !== "ArrowLeft" && e.key !== "ArrowRight"`,
		`show.querySelectorAll(".slides .slideshow-arrow")`,
	} {
		if !strings.Contains(JS, want) {
			t.Errorf("JS lacks %q", want)
		}
	}
	// Arrows keep white on dark whatever link colour the theme sets.
	for _, want := range []string{"--arrow-bg: rgba(0,0,0,.6)", "background: var(--arrow-bg) !important; color: #fff !important;", ".slides:focus-visible"} {
		if !strings.Contains(CSS, want) {
			t.Errorf("CSS lacks %q", want)
		}
	}
}

func TestFragmentsOpenTheirSlides(t *testing.T) {
	for _, want := range []string{
		"document.getElementById(",
		"slide === target || slide.contains(target)",
		`window.addEventListener("hashchange", openFragment)`,
		`document.addEventListener("click", followCurrentFragment)`,
		"link.hash === window.location.hash",
		"if (!openFragment()) {",
	} {
		if !strings.Contains(JS, want) {
			t.Errorf("slideshow JS does not open the slide that contains a fragment: missing %q", want)
		}
	}
}

func TestAuthoredNavigationClassesDoNotChangeLegacyOrAcceptFreeform(t *testing.T) {
	n := design.Node{Type: design.NodeSlideshow, Props: map[string]string{
		"arrowPlacement": "bottom-end", "arrowAppearance": "plain", "indicatorStyle": "numbers",
	}}
	want := []string{"studiora-slideshow", "arrows-bottom-end", "arrows-plain", "indicators-numbers"}
	if got := Classes(n); !slices.Equal(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	n.Props["arrowPlacement"] = "not-a-position"
	n.Props["arrowAppearance"] = "html"
	n.Props["indicatorStyle"] = "not-an-indicator"
	if got := Classes(n); !slices.Equal(got, []string{"studiora-slideshow"}) {
		t.Fatalf("untrusted class value leaked: %v", got)
	}
}
