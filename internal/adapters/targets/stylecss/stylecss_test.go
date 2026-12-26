package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

var opts = Options{Vars: Vars{
	Color: func(s string) string { return "C(" + s + ")" }, Font: func(s string) string { return "F(" + s + ")" },
	Size: func(s string) string { return "S(" + s + ")" }, Spacing: func(s string) string { return "P(" + s + ")" },
}, AssetPrefix: "../"}

var tokens = design.Tokens{
	Colors:    []design.Color{{Slug: "ink", Value: "#111111"}},
	Fonts:     []design.Font{{Slug: "body", Stack: "serif"}},
	FontSizes: []design.Size{{Slug: "big", Value: "2rem"}},
	Spacing:   []design.Size{{Slug: "md", Value: "1rem"}},
}

func TestDeclarationsResolveTokensThroughTheTargetsVars(t *testing.T) {
	got := strings.Join(opts.Declarations(tokens, design.NodeParagraph, map[string]string{
		"color": "ink", "fontFamily": "body", "fontSize": "big", "padding": "md 2px auto",
		"backgroundImage": "assets/a.png", "shadow": "large", "letterSpacing": "-1px",
	}), "; ")
	want := `background-image: url("../assets/a.png"); color: C(ink); font-family: F(body); font-size: S(big); letter-spacing: -1px; padding: P(md) 2px auto; box-shadow: ` + design.Shadows["large"]
	if got != want {
		t.Errorf("got  %s\nwant %s", got, want)
	}
	if d := opts.Declarations(tokens, design.NodeParagraph, map[string]string{"fontSize": "18px"}); d[0] != "font-size: 18px" {
		t.Errorf("a length font size must pass through, got %v", d)
	}
}

func TestDeviceRangesDoNotOverlap(t *testing.T) {
	want := []string{"(max-width: 599.98px)", "(min-width: 600px) and (max-width: 1023.98px)", "(min-width: 1024px)"}
	for i, w := range want {
		if got := tierQuery(i); got != w {
			t.Errorf("tier %d = %q, want %q", i, got, w)
		}
	}
}

func TestRulesAreMobileFirst(t *testing.T) {
	var b strings.Builder
	opts.Rules(&b, tokens, design.NodeColumn, ".x", map[string]string{"padding": "1rem", "width@desktop": "40%", "hidden@tablet": "true", "hidden@desktop": "false"})
	got := b.String()
	want := ".x { padding: 1rem; }\n" +
		"@media (min-width: 1024px) {\n  .x { --basis: 40%; flex: 0 1 40%; }\n}\n" +
		"@media (min-width: 600px) and (max-width: 1023.98px) {\n  .x { display: none !important; }\n}\n"
	if got != want {
		t.Errorf("got\n%s\nwant\n%s", got, want)
	}
}

func TestCanvasDrawsHiddenContentOnlyWhileItIsSelected(t *testing.T) {
	canvas := opts
	canvas.Preview = true
	var b strings.Builder
	canvas.Rules(&b, tokens, design.NodeGroup, ".x", map[string]string{"hidden@desktop": "true"})
	want := "@media (min-width: 1024px) {\n  .x:not([data-studiora-selected], :has([data-studiora-selected])) { display: none !important; }\n" +
		".x { opacity: .35; outline: 1px dashed currentColor; }\n}\n"
	if got := b.String(); got != want {
		t.Errorf("got\n%s\nwant\n%s", got, want)
	}
}

func TestArrowColourReachesTheArrowsOfOneSlideshow(t *testing.T) {
	n := design.Node{Type: design.NodeSlideshow, Props: map[string]string{"arrowColor": "accent"}}
	var b strings.Builder
	opts.NodeRules(&b, tokens, n, ".show", ".show")
	if Class(n) == "" || !strings.Contains(b.String(), ".show { --arrow-color: C(accent); }") {
		t.Fatalf("class %q, rules %s", Class(n), b.String())
	}
}

func TestClassIgnoresContent(t *testing.T) {
	a := design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "a", "margin": "0 auto"}}
	b := design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "b", "margin": "0 auto"}}
	if Class(a) == "" || Class(a) != Class(b) {
		t.Error("equal styles must share a class")
	}
	if Class(design.Node{Type: design.NodeParagraph, Props: map[string]string{"align": "center"}}) != "" {
		t.Error("a base content prop is not a style")
	}
	if Class(design.Node{Type: design.NodeParagraph, Props: map[string]string{"align@tablet": "center"}}) == "" {
		t.Error("a per-device content prop needs a class")
	}
}

func TestBoxDimensionsCompileAndKeepColumnBasisDistinct(t *testing.T) {
	var b strings.Builder
	opts.Rules(&b, tokens, design.NodeColumn, ".card", map[string]string{
		"width@desktop": "40%", "boxWidth": "300px", "boxHeight": "12rem",
		"minWidth": "100px", "maxHeight@tablet": "16rem",
	})
	for _, want := range []string{"width: 300px", "height: 12rem", "min-width: 100px", "max-height: 16rem", "--basis: 40%; flex: 0 1 40%;"} {
		if !strings.Contains(b.String(), want) {
			t.Fatalf("missing %q in %s", want, b.String())
		}
	}
}

func TestGridAxisGapsOverrideSharedGapWithinTheirDevice(t *testing.T) {
	var b strings.Builder
	opts.Rules(&b, tokens, design.NodeGroup, ".grid", map[string]string{
		"layout": "grid", "gap": "14px", "rowGap": "32px", "columnGap": "11px", "gap@mobile": "8px", "rowGap@mobile": "19px",
	})
	for _, want := range []string{"gap: 14px; column-gap: 11px; row-gap: 32px", "gap: 8px; row-gap: 19px"} {
		if !strings.Contains(b.String(), want) {
			t.Fatalf("missing ordered grid gaps %q in %s", want, b.String())
		}
	}
}

func TestMobileOverridesDoNotCascadeToLargerScreens(t *testing.T) {
	var b strings.Builder
	opts.Rules(&b, tokens, design.NodeGroup, ".x", map[string]string{
		"padding": "1rem", "padding@mobile": "2rem", "padding@tablet": "3rem", "hidden@mobile": "true",
		"animation@mobile": "rise", "backgroundImage": "assets/base.png",
		"backgroundImage@mobile": "assets/phone.png", "gradientFrom": "ink", "gradientTo": "ink",
		"gradientAngle@tablet": "45",
	})
	css := b.String()
	for _, want := range []string{
		"@media (width < 600px) and (prefers-reduced-motion: no-preference) {\n  .x { animation-name: studiora-enter-rise;",
		"@media (width < 600px) {\n  .x { padding: 2rem; }",
		"@media (width < 600px) {\n  .x { display: none !important; }",
		"@media (min-width: 600px) {\n  .x { padding: 3rem; }",
		`linear-gradient(45deg, C(ink), C(ink)), url("../assets/base.png")`,
	} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q in:\n%s", want, css)
		}
	}
	for _, marker := range []string{"phone.png", "display: none !important", "animation-name: studiora-enter-rise"} {
		if strings.Count(css, marker) != 1 {
			t.Errorf("phone-only %q leaked or was absent:\n%s", marker, css)
		}
	}
}

func TestAlignItemsAreStyledAndSurviveResponsiveLayoutChanges(t *testing.T) {
	n := design.Node{Type: design.NodeGroup, Props: map[string]string{
		"layout": "row", "alignItems": "end", "layout@tablet": "stack",
		"alignItems@mobile": "start", "alignItems@desktop": "stretch",
	}}
	if Props(n)["alignItems"] != "end" || Class(n) == "" {
		t.Fatal("container alignment must be emitted as a node style")
	}
	var b strings.Builder
	opts.Rules(&b, tokens, n.Type, ".x", Props(n))
	for _, want := range []string{
		".x { align-items: flex-end; }",
		"@media (width < 600px) {\n  .x { align-items: flex-start; }",
		"@media (min-width: 600px) {\n  .x { display: flex; flex-direction: column; flex-wrap: nowrap; align-items: flex-end; }",
		"@media (min-width: 1024px) {\n  .x { align-items: stretch; }",
	} {
		if !strings.Contains(b.String(), want) {
			t.Errorf("missing %q in:\n%s", want, b.String())
		}
	}
}

func TestIndividualAlignmentTargetsTheLayoutItem(t *testing.T) {
	n := design.Node{Type: design.NodeButton, Props: map[string]string{
		"alignSelf": "end", "alignSelf@mobile": "auto", "padding": "1rem",
	}}
	var b strings.Builder
	opts.NodeRules(&b, tokens, n, ".button", ".button-wrapper")
	for _, want := range []string{
		".button { padding: 1rem; }", ".button-wrapper { align-self: flex-end; }",
		"@media (width < 600px) {\n  .button-wrapper { align-self: auto; }",
	} {
		if !strings.Contains(b.String(), want) {
			t.Errorf("missing %q in:\n%s", want, b.String())
		}
	}
}

func TestDirectionalSpacingUsesTheCorrectBoxAndCascades(t *testing.T) {
	n := design.Node{Type: design.NodeButton, Props: map[string]string{
		"padding": "1px", "paddingX": "md", "paddingLeft": "8px", "paddingBottom": "2px", "paddingY@mobile": "3px",
		"margin": "0", "marginY": "5px", "marginTop": "-6px", "marginX@tablet": "auto", "marginRight@desktop": "0",
	}}
	var b strings.Builder
	opts.NodeRules(&b, tokens, n, ".button", ".item")
	css := b.String()
	for _, want := range []string{
		".button { padding: 1px; padding-left: P(md); padding-right: P(md); padding-bottom: 2px; padding-left: 8px; }",
		"@media (width < 600px) {\n  .button { padding-top: 3px; padding-bottom: 3px; }",
		".item { margin: 0; margin-top: 5px; margin-bottom: 5px; margin-top: -6px; }",
		"@media (min-width: 600px) {\n  .item { margin-left: auto; margin-right: auto; }",
		"@media (min-width: 1024px) {\n  .item { margin-right: 0; }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q in:\n%s", want, css)
		}
	}
	if strings.Contains(css, ".button { margin") {
		t.Errorf("margin is applied to the inner button as well:\n%s", css)
	}
	b.Reset()
	n.Props = map[string]string{"margin": "1rem"}
	opts.NodeRules(&b, tokens, n, ".button", ".item")
	if got, want := b.String(), ".button { margin: 1rem; }\n"; got != want {
		t.Errorf("legacy margin output changed: got %q, want %q", got, want)
	}
}

func TestDirectionalSpacingHigherScopeWinsOverEarlierSide(t *testing.T) {
	var b strings.Builder
	opts.Rules(&b, tokens, design.NodeButton, ".x", map[string]string{
		"paddingTop": "4px", "paddingLeft": "5px", "paddingX@mobile": "6px",
		"padding@tablet": "7px", "paddingRight@tablet": "9px", "paddingY@desktop": "10px",
	})
	want := ".x { padding-left: 5px; padding-top: 4px; }\n" +
		"@media (width < 600px) {\n  .x { padding-left: 6px; padding-right: 6px; }\n}\n" +
		"@media (min-width: 600px) {\n  .x { padding: 7px; padding-right: 9px; }\n}\n" +
		"@media (min-width: 1024px) {\n  .x { padding-top: 10px; padding-bottom: 10px; }\n}\n"
	if got := b.String(); got != want {
		t.Errorf("earlier scopes must not be copied into higher scopes:\n%s\nwant:\n%s", got, want)
	}
}

func TestFixedContainerHeightDisablesOnlyTheEditorEmptyHint(t *testing.T) {
	preview := opts
	preview.Preview = true
	const marker = "--studiora-editor-empty-min-block: 0px"
	group := map[string]string{"boxHeight": "18px", "minHeight": "12px"}
	got := strings.Join(preview.Declarations(tokens, design.NodeGroup, group), "; ")
	if !strings.Contains(got, marker) || !strings.Contains(got, "min-height: 12px") {
		t.Fatalf("the hint should yield without changing authored dimensions: %s", got)
	}
	for _, none := range []string{
		strings.Join(opts.Declarations(tokens, design.NodeGroup, group), "; "),
		strings.Join(preview.Declarations(tokens, design.NodeGroup, map[string]string{"minHeight": "12px"}), "; "),
		strings.Join(preview.Declarations(tokens, design.NodeImage, group), "; "),
	} {
		if strings.Contains(none, marker) {
			t.Fatalf("unexpected empty-container marker: %s", none)
		}
	}
}

func TestFixedDividerLineColorIsIndependentAndScoped(t *testing.T) {
	n := design.Node{Type: design.NodeSeparator, Props: map[string]string{"dividerKind": "line", "dividerFixedColor": "#2c3c76"}}
	if Class(n) == "" || Props(n)["dividerFixedColor"] != "#2c3c76" {
		t.Fatal("fixed colour must travel with the authored style class")
	}
	got := strings.Join(opts.Declarations(tokens, n.Type, Props(n)), ";")
	if !strings.Contains(got, "--divider-fixed-color: #2c3c76") {
		t.Fatalf("no independent fixed CSS value: %s", got)
	}
	for _, v := range []string{"var(--x)", "#123456; color:red"} {
		if got := opts.Declarations(tokens, n.Type, map[string]string{"dividerFixedColor": v}); len(got) != 0 {
			t.Fatalf("unsafe style emitted %v", got)
		}
	}
	if got := opts.Declarations(tokens, design.NodeParagraph, Props(n)); len(got) != 0 {
		t.Fatalf("divider style leaked to paragraph %v", got)
	}
}

func TestImageHeightRulesSizeTheMediaWithoutConstrainingItsCaption(t *testing.T) {
	n := design.Node{Type: design.NodeImage, Props: map[string]string{
		"boxWidth": "280px", "boxHeight": "160px", "maxHeight@mobile": "120px",
	}}
	var b strings.Builder
	opts.NodeRules(&b, tokens, n, ".image-size", ".image-size")
	got := b.String()
	const media = ".image-size:where(img), .image-size:where(figure) > :where(img), .image-size:where(figure) > :where(a) > :where(img)"
	for _, want := range []string{
		media + " { object-fit: contain; }",
		media + " { height: 160px; }",
		"@media (width < 600px) {\n  " + media + " { max-height: 120px; }",
		".image-size { width: 280px; }",
	} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in\n%s", want, got)
		}
	}
	if strings.Contains(got, ".image-size { height:") || strings.Contains(got, ".image-size { max-height:") {
		t.Fatalf("figure still has a fixed height:\n%s", got)
	}
}
