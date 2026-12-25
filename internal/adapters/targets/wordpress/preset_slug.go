package wordpress

import (
	"fmt"
	"regexp"
	"strings"

	"studiora/internal/domain/design"
)

// slugWords splits one hyphen-free piece of a slug as WordPress does: a
// closing ordinal such as 21st stays whole, every other run of digits is a
// word of its own.
var slugWords = regexp.MustCompile(`[0-9]*(?:1st|2nd|3rd|[04-9]th)$|[0-9]+|[a-z]+`)

// presetSlug is the form WordPress gives a theme.json preset slug in the
// custom properties and classes it generates (_wp_to_kebab_case). It puts
// hyphens between letters and digits, so a slug such as sand-4c48 has to be
// written sand-4-c-48 everywhere the theme refers to the preset. The preset
// itself and block attributes keep the original slug.
func presetSlug(slug string) string {
	var words []string
	for _, piece := range strings.Split(slug, "-") {
		words = append(words, slugWords.FindAllString(piece, -1)...)
	}
	return strings.Join(words, "-")
}

// presetVar refers to the custom property WordPress generates for a preset.
func presetVar(kind, slug string) string {
	return "var(--wp--preset--" + kind + "--" + presetSlug(slug) + ")"
}

// presetInline rewrites the colour, font and size spans of rich text to the generated
// slugs, leaving the design's own tree alone.
func presetInline(nodes []design.Inline) []design.Inline {
	out := make([]design.Inline, len(nodes))
	for i, n := range nodes {
		n.Color, n.Font, n.Size = presetSlug(n.Color), presetSlug(n.Font), presetSlug(n.Size)
		n.Children = presetInline(n.Children)
		out[i] = n
	}
	return out
}

// presetSlugIssues reports presets WordPress cannot tell apart: it keeps
// only the last value of two slugs that become the same.
func presetSlugIssues(t design.Tokens) []design.Issue {
	var out []design.Issue
	check := func(kind string, slugs []string) {
		first := map[string]string{}
		for i, slug := range slugs {
			key := presetSlug(slug)
			if prev, ok := first[key]; ok {
				out = append(out, design.Issue{Path: fmt.Sprintf("tokens.%s/%d", kind, i), Code: "preset-slug-collision",
					Message: fmt.Sprintf("WordPress reads %q and %q as the same preset and uses one value for both. Rename one of them.", prev, slug)})
				continue
			}
			first[key] = slug
		}
	}
	var colors, fonts, sizes, spacing []string
	for _, c := range t.Colors {
		colors = append(colors, c.Slug)
	}
	for _, f := range t.Fonts {
		fonts = append(fonts, f.Slug)
	}
	for _, s := range t.FontSizes {
		sizes = append(sizes, s.Slug)
	}
	for _, s := range t.Spacing {
		spacing = append(spacing, s.Slug)
	}
	check("colors", colors)
	check("fonts", fonts)
	check("fontSizes", sizes)
	check("spacing", spacing)
	return out
}
