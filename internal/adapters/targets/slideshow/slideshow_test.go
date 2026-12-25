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
	for _, want := range []string{"--arrow-bg: rgba(0,0,0,.6)", "--arrow-ink: #fff;", "background: var(--arrow-bg) !important; color: var(--arrow-color, var(--arrow-ink)) !important;",
		// The light set is the reverse pair, never white on light.
		"navigation-light { --arrow-bg: rgba(255,255,255,.88); --arrow-ink: #151515;", ".slides:focus-visible"} {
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

func TestCounterPlacementToneAndEndsAreClosedChoices(t *testing.T) {
	n := design.Node{Type: design.NodeSlideshow, Props: map[string]string{
		"indicatorStyle": "fraction", "indicatorPlacement": "below", "navigationTone": "light", "loop": "false", "arrowBackground": "none",
	}}
	want := []string{"studiora-slideshow", "indicators-fraction", "indicators-at-below", "navigation-light", "arrows-clear", "no-loop"}
	if got := Classes(n); !slices.Equal(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	for _, rule := range []string{".indicators-at-below {", ".navigation-light {", `.slideshow-arrow[aria-disabled="true"]`} {
		if !strings.Contains(CSS, rule) {
			t.Errorf("no style for %s", rule)
		}
	}
	// WordPress puts a gap above every sibling in its flow, arrows included.
	if !strings.Contains(CSS, ":root .slideshow-arrow { position: absolute; margin: 0;") {
		t.Error("a CMS block gap would push the arrows off centre")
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

func TestSeveralSlidesNeverFade(t *testing.T) {
	n := design.Node{Type: design.NodeSlideshow, Props: map[string]string{"transition": "fade", "slidesShown@desktop": "3", "arrowPlacement": "above-end", "arrowAppearance": "words"}}
	if got := Classes(n); !slices.Equal(got, []string{"studiora-slideshow", "arrows-above-end", "arrows-words"}) {
		t.Errorf("got %v", got)
	}
	n.Props["slidesShown@desktop"] = "1"
	if !slices.Contains(Classes(n), "has-fade") {
		t.Error("one slide at a time can fade")
	}
	// A slideshow inside a slide starts from one slide again.
	if !strings.Contains(CSS, ":where(.studiora-slideshow) { --slides: 1;") {
		t.Error("a nested slideshow would inherit the outer count")
	}
}

func TestArrowWordsMatchTheScript(t *testing.T) {
	for _, language := range []string{"fr-CA", "pt", "es", "ar", "en", ""} {
		previous, next := Words(language)
		if want := `["` + previous + `", "` + next + `"]`; !strings.Contains(JS, want) {
			t.Errorf("the script lacks %s", want)
		}
	}
}

func TestSeeThroughWordsKeepTheirTextSize(t *testing.T) {
	if !strings.Contains(CSS, ".studiora-slideshow:not(.arrows-words) > .slideshow-arrow > span:dir(rtl) { direction: ltr;") {
		t.Error("the browser turns chevrons round by itself, and words must not be mirrored on right-to-left pages")
	}
	if !strings.Contains(CSS, ".arrows-clear:not(.arrows-words) { --arrow-glyph: 2rem; }") {
		t.Error("the size of a lone arrow would also enlarge Previous and Next")
	}
}
