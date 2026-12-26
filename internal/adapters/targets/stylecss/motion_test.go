package stylecss

import (
	"regexp"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestEntranceRulesRespectMotionAndDeviceOverrides(t *testing.T) {
	var css strings.Builder
	opts.Rules(&css, tokens, design.NodeGroup, ".entrance", map[string]string{
		"rotate":                "-17",
		"rotate@desktop":        "0",
		"animation":             "rise",
		"animation@desktop":     "slide-right",
		"animationDelay":        "600",
		"animationDelay@tablet": "0",
	})
	got := css.String()
	for _, want := range []string{
		".entrance { rotate: -17deg; }",
		"@media (min-width: 1024px) {\n  .entrance { rotate: 0deg; }\n}",
		"@media (prefers-reduced-motion: no-preference) {\n  .entrance { animation-name: studiora-enter-rise; " +
			"animation-duration: 500ms; animation-timing-function: ease-out; animation-iteration-count: 1; " +
			"animation-fill-mode: none; animation-delay: 600ms; }\n}",
		"@media (min-width: 600px) and (prefers-reduced-motion: no-preference) {\n  .entrance { animation-delay: 0ms; }\n}",
		"@media (min-width: 1024px) and (prefers-reduced-motion: no-preference) {\n  .entrance { animation-name: studiora-enter-slide-right;",
	} {
		if !strings.Contains(got, want) {
			t.Errorf("CSS lacks %q:\n%s", want, got)
		}
	}
	for _, wrong := range []string{" transform:", "visibility:", "opacity:", "animation-fill-mode: backwards", "animation-fill-mode: both"} {
		if strings.Contains(got, wrong) {
			t.Errorf("entrance rules unexpectedly contain %q:\n%s", wrong, got)
		}
	}
}

func TestEntranceKeyframesEmitOnlyUsedEffectsOnce(t *testing.T) {
	var css strings.Builder
	WriteEntranceKeyframes(&css, &design.Document{})
	if css.Len() != 0 {
		t.Fatalf("unused motion emitted CSS:\n%s", css.String())
	}

	doc := &design.Document{
		Tokens: design.Tokens{
			Body:     map[string]string{"animation": "fade"},
			Elements: map[string]map[string]string{"paragraph": {"animation@tablet": "rise"}},
		},
		Parts: []design.Part{{Nodes: []design.Node{
			{Type: design.NodeGroup, Props: map[string]string{"animation": "fade"}},
		}}},
		Templates: []design.Template{{Nodes: []design.Node{
			{Type: design.NodeGroup, Props: map[string]string{"animation": "zoom"}},
		}}},
		Pages: []design.Page{{Nodes: []design.Node{
			{Type: design.NodeGroup, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"animation@desktop": "slide-left"}},
			}},
		}}},
	}
	WriteEntranceKeyframes(&css, doc)
	got := css.String()
	if !strings.HasPrefix(got, "@media (prefers-reduced-motion: no-preference) {\n") {
		t.Errorf("keyframes should require motion allowance:\n%s", got)
	}
	for _, name := range []string{"fade", "rise", "zoom", "slide-left"} {
		if count := strings.Count(got, "@keyframes studiora-enter-"+name+" {"); count != 1 {
			t.Errorf("%s keyframe emitted %d times, want 1:\n%s", name, count, got)
		}
	}
	for _, wrong := range []string{"@keyframes studiora-enter-slide-right", "transform:"} {
		if strings.Contains(got, wrong) {
			t.Errorf("keyframes unexpectedly contain %q:\n%s", wrong, got)
		}
	}
	if regexp.MustCompile(`opacity:\s*0(?:\.0+)?\s*[;}]`).MatchString(got) {
		t.Errorf("an entrance keyframe hides content completely:\n%s", got)
	}
	for _, want := range []string{"translate:", "scale:", "opacity:"} {
		if !strings.Contains(got, want) {
			t.Errorf("keyframes lack %q:\n%s", want, got)
		}
	}
}

func TestAppearsAfterScrolling(t *testing.T) {
	d := &design.Document{Pages: []design.Page{{Nodes: []design.Node{{Type: design.NodeGroup, Props: map[string]string{"appears": "scrolled", "appears@desktop": "always"}}}}}}
	var css strings.Builder
	WriteEntranceKeyframes(&css, d)
	if !strings.Contains(css.String(), "@keyframes studiora-appear") {
		t.Fatal("the keyframes are missing")
	}
	for _, preview := range []bool{false, true} {
		var b strings.Builder
		Options{Preview: preview}.Rules(&b, design.Tokens{}, design.NodeGroup, ".x", d.Pages[0].Nodes[0].Props)
		for _, want := range []string{"@supports (animation-timeline: scroll()) { .x { " + AppearScrolled, "{ .x { animation: none; }"} {
			if strings.Contains(b.String(), want) == preview {
				t.Errorf("preview %v: %s", preview, b.String())
			}
		}
		if strings.Count(b.String(), "{") != strings.Count(b.String(), "}") {
			t.Errorf("unbalanced: %s", b.String())
		}
	}
}
