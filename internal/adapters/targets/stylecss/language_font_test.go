package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestLanguageFontReachesOnlyItsLanguage(t *testing.T) {
	font := func(slug string) string { return "var(--font-" + slug + ")" }
	d := &design.Document{Site: &design.Site{Locales: []design.ContentLocale{
		{Tag: "fr", OnPage: true}, {Tag: "ar", OnPage: true, Font: "arabic", HeadingLineHeight: "1.25"},
	}}}
	want := ":is(body, body *):lang(ar):not(code, pre, kbd, samp, code *, pre *, #bar, #bar *) { font-family: var(--font-arabic) !important; }\n" +
		"body :is(h1, h2, h3, h4, h5, h6):lang(ar) { line-height: 1.25 !important; }\n"
	if got := LanguageFontCSS(d, "body", "#bar", font); got != want {
		t.Errorf("got %s", got)
	}
	// A plugin that shows the languages on one page needs the rule as well.
	whole := d.WithoutPageLanguages()
	if got := LanguageFontCSS(&whole, "body", "#bar", font); got != want {
		t.Errorf("without the page languages: %s", got)
	}
	d.Site.Locales = d.Site.Locales[:1]
	if got := LanguageFontCSS(d, "body", "", font); strings.TrimSpace(got) != "" {
		t.Errorf("no font chosen, yet %s", got)
	}
}
