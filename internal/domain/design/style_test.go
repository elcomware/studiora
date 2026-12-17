package design

import (
	"strings"
	"testing"
)

// s1 returns the simple starter with S1 tokens added.
func s1(t *testing.T) Document {
	d := load(t, "simple")
	d.Tokens.Spacing = []Size{{Slug: "s", Name: "Small", Value: "0.5rem"}, {Slug: "l", Name: "Large", Value: "2rem"}}
	d.Tokens.Body = map[string]string{"backgroundImage": "assets/paper.jpg", "backgroundSize": "cover"}
	d.Tokens.Elements = map[string]map[string]string{
		"button":     {"borderRadius": "999px", "padding": "s l", "fontWeight": "600"},
		"link:hover": {"color": "accent"},
		"h1":         {"fontSize": "3rem", "fontSize@desktop": "4rem", "letterSpacing": "-0.02em"},
	}
	return d
}

func withProps(d Document, props map[string]string) Document {
	n := Node{Type: NodeHeading, Props: map[string]string{"text": "Hi"}}
	for k, v := range props {
		n.Props[k] = v
	}
	d.Pages[0].Nodes = append([]Node{n}, d.Pages[0].Nodes...)
	return d
}

func TestS1DocumentIsValid(t *testing.T) {
	d := s1(t)
	d = withProps(d, map[string]string{
		"text": "Hello", "background": "accent", "padding": "l", "padding@tablet": "2rem 4rem",
		"margin": "0 auto", "borderWidth": "1px", "borderStyle": "solid", "borderColor": "contrast",
		"borderRadius": "4px 4px 0 0", "shadow": "medium", "minHeight": "50vh", "maxWidth": "40rem",
		"fontSize": "large", "fontSize@desktop": "3rem", "fontFamily": "body", "lineHeight": "1.3",
		"textTransform": "uppercase", "textAlign": "center", "hidden@desktop": "true",
		"backgroundImage": "https://example.com/hero.jpg", "backgroundPosition": "top",
	})
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("valid S1 document refused: %v", got)
	}
}

func TestS1Refusals(t *testing.T) {
	for _, c := range []struct {
		name  string
		props map[string]string
		want  string
	}{
		{"unknown property", map[string]string{"colour": "accent"}, `has no property "colour"`},
		{"unknown device", map[string]string{"padding@watch": "1rem"}, `unknown device "watch"`},
		{"text per mobile", map[string]string{"text@mobile": "x"}, `"text" cannot differ per device`},
		{"text per device", map[string]string{"text@tablet": "x"}, `"text" cannot differ per device`},
		{"bad colour", map[string]string{"borderColor": "pink"}, `unknown colour "pink"`},
		{"five box values", map[string]string{"padding": "1px 1px 1px 1px 1px"}, "1 to 4 values"},
		{"unknown spacing", map[string]string{"padding": "huge"}, `"huge" is not a length or a spacing size`},
		{"auto padding", map[string]string{"padding": "auto"}, `"auto" is not a length`},
		{"bad enum", map[string]string{"shadow": "giant"}, `"giant" is not a valid shadow`},
		{"css injection", map[string]string{"backgroundImage": "https://x/a.png) ; color:red"}, "must not contain"},
		{"unsafe image", map[string]string{"backgroundImage": "javascript:alert(1)"}, "safe URL"},
		{"bad font", map[string]string{"fontFamily": "comic"}, `unknown font "comic"`},
		{"bad size", map[string]string{"fontSize": "big"}, "size token or a CSS length"},
		{"bad number", map[string]string{"lineHeight": "1.5em"}, "unitless number"},
		{"enum per device", map[string]string{"align@tablet": "middle"}, `"middle" is not a valid align@tablet`},
	} {
		t.Run(c.name, func(t *testing.T) {
			got := strings.Join(issues(t, withProps(load(t, "simple"), c.props)), "\n")
			if !strings.Contains(got, c.want) {
				t.Fatalf("want %q in issues, got:\n%s", c.want, got)
			}
		})
	}
}

func TestS1TokenRefusals(t *testing.T) {
	d := s1(t)
	d.Tokens.Spacing = append(d.Tokens.Spacing, Size{Slug: "s", Value: "1rem"}, Size{Slug: "x", Value: "wide"})
	d.Tokens.Body["fontFamily"] = "missing"
	d.Tokens.Elements["blink"] = map[string]string{"color": "accent"}
	d.Tokens.Elements["button"]["glow"] = "yes"
	got := strings.Join(issues(t, d), "\n")
	for _, want := range []string{
		`tokens.spacing[2]: invalid or duplicate slug "s"`,
		`tokens.spacing[3]: spacing must be a CSS length`,
		`tokens.body: unknown font "missing"`,
		`tokens.elements: unknown element "blink"`,
		`tokens.elements.button: unknown style property "glow"`,
	} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in:\n%s", want, got)
		}
	}
}

func TestResponsiveContentProps(t *testing.T) {
	d := load(t, "simple")
	for i := range d.Parts {
		for j := range d.Parts[i].Nodes {
			if d.Parts[i].Nodes[j].Type == NodeGroup {
				d.Parts[i].Nodes[j].Props["layout@tablet"] = "row"
				d.Parts[i].Nodes[j].Props["gap@desktop"] = "3rem"
			}
		}
	}
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("responsive layout props refused: %v", got)
	}
}

func TestStylesSplitsByDevice(t *testing.T) {
	s := Styles(map[string]string{
		"text": "Hi", "padding": "1rem", "padding@tablet": "2rem", "hidden@desktop": "true", "color": "",
	})
	if len(s.Base) != 1 || s.Base["padding"] != "1rem" {
		t.Fatalf("base = %v", s.Base)
	}
	if s.Overrides[DeviceTablet]["padding"] != "2rem" || s.Overrides[DeviceDesktop]["hidden"] != "true" {
		t.Fatalf("overrides = %v", s.Overrides)
	}
	if (StyleSet{}).Empty() != true || s.Empty() {
		t.Fatal("Empty is wrong")
	}
}

// Every style kind is reachable and every enum lists values, so the
// contract table and the code cannot drift apart unnoticed.
func TestStylePropsTable(t *testing.T) {
	for name, p := range StyleProps {
		if p.Kind == KindEnum && len(p.Values) == 0 {
			t.Errorf("%s: enum without values", name)
		}
	}
	for _, s := range []string{"none", "small", "medium", "large"} {
		if Shadows[s] == "" {
			t.Errorf("shadow %q has no CSS value", s)
		}
	}
	if len(Breakpoints) != 2 || Breakpoints[0].Device != DeviceTablet {
		t.Fatalf("breakpoints = %v", Breakpoints)
	}
}

func TestBoxDimensionsAcceptResponsiveLengths(t *testing.T) {
	valid := withProps(load(t, "simple"), map[string]string{
		"boxWidth": "60%", "boxHeight": "12rem", "minWidth": "200px",
		"maxHeight@desktop": "50vh", "boxWidth@tablet": "24rem", "boxWidth@mobile": "90%",
	})
	if got := issues(t, valid); len(got) != 0 {
		t.Fatalf("valid box dimensions refused: %v", got)
	}
	for _, bad := range []string{"-5px", "12", "12px; color:red"} {
		invalid := withProps(load(t, "simple"), map[string]string{"boxHeight": bad})
		if got := strings.Join(issues(t, invalid), "\n"); !strings.Contains(got, "boxHeight must be a CSS length") {
			t.Fatalf("unsafe or invalid height %q was not rejected: %s", bad, got)
		}
	}
}

func TestGridGapLengthsValidateAndRejectUnsafeDeclarations(t *testing.T) {
	valid := withProps(load(t, "simple"), map[string]string{"rowGap": "2rem", "columnGap@mobile": "10px"})
	if got := issues(t, valid); len(got) != 0 {
		t.Fatalf("valid grid gaps refused: %v", got)
	}
	for _, bad := range []string{"-8px", "11px; color: red"} {
		invalid := withProps(load(t, "simple"), map[string]string{"columnGap": bad})
		if got := strings.Join(issues(t, invalid), "\n"); !strings.Contains(got, "columnGap must be a CSS length") {
			t.Fatalf("invalid column gap %q not rejected: %s", bad, got)
		}
	}
}

func TestDirectionalSpacing(t *testing.T) {
	d := withProps(s1(t), map[string]string{
		"paddingTop": "s", "paddingRight": "0", "paddingBottom": "1em", "paddingLeft": "1%",
		"paddingX@mobile": "l", "paddingY@tablet": "2rem",
		"marginTop": "-2px", "marginRight": "auto", "marginBottom": "l", "marginLeft": "-1em",
		"marginX": "0", "marginY@desktop": "-1vh",
	})
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("valid directional spacing refused: %v", got)
	}
	for key, value := range map[string]string{
		"paddingTop": "-1px", "paddingX@mobile": "auto", "paddingLeft": "1px 2px", "marginY": "2rem auto",
		"marginRight@desktop": "url(a)", "marginLeft": "missing",
	} {
		t.Run(key, func(t *testing.T) {
			got := strings.Join(issues(t, withProps(s1(t), map[string]string{key: value})), "\n")
			if !strings.Contains(got, "not a length or a spacing size") {
				t.Errorf("invalid %s = %q was not recognized as invalid spacing: %s", key, value, got)
			}
		})
	}
}
