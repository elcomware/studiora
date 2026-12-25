package targetcoverage

import (
	"reflect"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestEveryTokenFieldIsCompiledOrReported(t *testing.T) {
	type sample struct {
		set  func(*design.Tokens)
		want string
	}
	// Use unique authored values, not defaults that could pass even if a field
	// was ignored. Scroll-to-top must emit a link, not just unused CSS.
	samples := map[string]sample{
		"colors": {func(ts *design.Tokens) {
			ts.Colors = append(ts.Colors, design.Color{Slug: "coverage-test", Name: "Coverage test", Value: "#12a34b"})
		}, "#12a34b"},
		"fonts": {func(ts *design.Tokens) {
			ts.Fonts = append(ts.Fonts, design.Font{Slug: "coverage-font", Name: "Coverage font", Stack: "Coverage Serif, serif"})
		}, "Coverage Serif, serif"},
		"fontSizes": {func(ts *design.Tokens) {
			ts.FontSizes = append(ts.FontSizes, design.Size{Slug: "coverage-size", Name: "Coverage size", Value: "31.7px"})
		}, "31.7px"},
		"contentWidth": {func(ts *design.Tokens) { ts.ContentWidth = "713px" }, "713px"},
		"wideWidth":    {func(ts *design.Tokens) { ts.WideWidth = "1093px" }, "1093px"},
		"base":         {func(ts *design.Tokens) { ts.Base.LineHeight = "1.731" }, "1.731"},
		"regionGap":    {func(ts *design.Tokens) { ts.RegionGap = "19.3px" }, "margin-block-start: 19.3px"},
		"spacing": {func(ts *design.Tokens) {
			ts.Spacing = append(ts.Spacing, design.Size{Slug: "coverage-gap", Name: "Coverage gap", Value: "37.3px"})
		}, "37.3px"},
		"body": {func(ts *design.Tokens) {
			ts.Body = map[string]string{"paddingTop": "23.7px"}
		}, "padding-top: 23.7px"},
		"scrollToTop":      {func(ts *design.Tokens) { ts.ScrollToTop = true }, `<a class="to-top" href="#" aria-label="Back to top"`},
		"scrollToTopStyle": {func(ts *design.Tokens) { ts.ScrollToTop = true; ts.ScrollToTopStyle = "rounded-square" }, `.to-top { border-radius: .55rem; }`},
		"elements": {func(ts *design.Tokens) {
			ts.Elements = map[string]map[string]string{"h2": {"letterSpacing": "7.3px"}}
		}, "letter-spacing: 7.3px"},
	}
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			fields := reflect.TypeFor[design.Tokens]()
			for i := range fields.NumField() {
				field, _, _ := strings.Cut(fields.Field(i).Tag.Get("json"), ",")
				t.Run(field, func(t *testing.T) {
					probe, ok := samples[field]
					if !ok {
						t.Fatal("new design token field needs an output or Compatibility assertion")
					}
					src := source(t)
					probe.set(&src.Design.Tokens)
					if field == "scrollToTopStyle" {
						src.Design.Schema = 26 // First schema that can preserve the appearance.
					}
					src.Design.Schema = src.Design.ForWrite().Schema
					if reported(target, src, "tokens."+field, "") {
						return
					}
					out := compile(t, target, src)
					contents := out.css + string(out.files[src.Slug+"/theme.json"])
					if field == "scrollToTop" {
						contents = out.markup
					}
					if !strings.Contains(contents, probe.want) {
						t.Errorf("%s neither compiled nor reported tokens.%s; missing %q", target.Info().ID, field, probe.want)
					}
				})
			}
		})
	}
}
