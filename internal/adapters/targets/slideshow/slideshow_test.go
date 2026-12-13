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
