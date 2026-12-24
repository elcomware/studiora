package targetcoverage

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestEveryElementDefaultIsCompiledOrReported(t *testing.T) {
	// These selectors identify the rendered elements. An empty selector or
	// the value appearing on an unrelated rule does not cover the key.
	selectors := map[string][2]string{
		"link":                 {"a:where(:not(.button.is-fill))", ":root a:where(:not(.wp-element-button))"},
		"link:hover":           {"a:where(:not(.button.is-fill)):hover", ":root a:where(:not(.wp-element-button)):hover"},
		"button":               {".button.is-fill", ":root .wp-block-button:not(.is-style-outline, .is-style-text) .wp-block-button__link"},
		"button:hover":         {".button.is-fill:hover", ":root .wp-block-button:not(.is-style-outline, .is-style-text) .wp-block-button__link:hover"},
		"button-outline":       {".button.is-outline", ":root .wp-block-button.is-style-outline .wp-block-button__link"},
		"button-outline:hover": {".button.is-outline:hover", ":root .wp-block-button.is-style-outline .wp-block-button__link:hover"},
		"button-text":          {".button.is-text", ":root .wp-block-button.is-style-text .wp-block-button__link"},
		"button-text:hover":    {".button.is-text:hover", ":root .wp-block-button.is-style-text .wp-block-button__link:hover"},
		"heading":              {"h1, h2, h3, h4, h5, h6", ":root :is(h1, h2, h3, h4, h5, h6)"},
		"h1":                   {"h1", ":root h1"},
		"h2":                   {"h2", ":root h2"},
		"h3":                   {"h3", ":root h3"},
		"h4":                   {"h4", ":root h4"},
		"h5":                   {"h5", ":root h5"},
		"h6":                   {"h6", ":root h6"},
		"site-title":           {".site-title", ":root .wp-block-site-title"},
		"menu":                 {".menu", ":root .wp-block-navigation"},
		"paragraph":            {"p:where(:not(.site-title, .site-tagline, .copyright, .quote p))", ":root p:where(:not(.wp-block-site-title, .site-tagline, .copyright, .wp-block-quote p))"},
		"quote":                {".quote", ":root .wp-block-quote"},
		"separator":            {".separator", ":root .wp-block-separator"},
		"list":                 {".list", ":root .wp-block-list"},
		"table":                {".table", ":root .wp-block-table"},
		"table-header":         {".table thead th", ":root .wp-block-table :where(thead) th"},
		"widget":               {".area > :where(*)", ":root :where(.wp-block-template-part.area) > :where(*)"},
		"widget-title":         {".area :where(h1, h2, h3, h4, h5, h6)", ":root :where(.wp-block-template-part.area) :where(h1, h2, h3, h4, h5, h6)"},
		"post-title":           {".studiora-post-title", ":root .studiora-post-title"},
		"post-title:hover":     {".studiora-post-title > a:hover", ":root .studiora-post-title > a:hover"},
		"post-meta":            {".studiora-post-meta", ":root .studiora-post-meta"},
		"breadcrumbs":          {".studiora-breadcrumbs", ":root .studiora-breadcrumbs"},
		"pagination":           {".studiora-pagination", ":root .studiora-pagination"},
	}
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			for _, key := range design.ElementKeys {
				t.Run(key, func(t *testing.T) {
					pair, ok := selectors[key]
					if !ok {
						t.Fatal("element key needs a selector or Compatibility assertion")
					}
					src := source(t)
					src.Design.Tokens.Elements = map[string]map[string]string{key: {"letterSpacing": "7px"}}
					out := compile(t, target, src)
					selector := pair[0]
					if isBlockTheme(out, src.Slug) {
						selector = pair[1]
					}
					if hasElementRule(out.css, selector) || reported(target, src, "tokens.elements."+key, "letterSpacing") {
						return
					}
					t.Errorf("%s neither styles %q with %q nor reports tokens.elements.%s", target.Info().ID, key, selector, key)
				})
			}
		})
	}
}

func hasElementRule(css, selector string) bool {
	for line := range strings.Lines(css) {
		if strings.HasPrefix(strings.TrimSpace(line), selector+" { ") &&
			strings.Contains(line, "letter-spacing: 7px;") {
			return true
		}
	}
	return false
}
