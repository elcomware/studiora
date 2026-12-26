package design

import (
	"fmt"
	"regexp"
	"slices"
	"strings"
)

// ContentLocale is an authored public language, not the editor language.
// The project's existing Site.Language remains the unprefixed primary.
type ContentLocale struct {
	Tag       string `json:"tag"`
	Label     string `json:"label"`
	Direction string `json:"direction,omitempty"`
	// OnPage keeps this language on the pages themselves, as translations of
	// their words, instead of on a separate page version (schema 29).
	OnPage bool `json:"onPage,omitempty"`
	// Hidden is a language still being prepared: exports leave it out.
	Hidden bool `json:"hidden,omitempty"`
	// Font is the tokens.fonts slug that every text in this language uses, for
	// letters the site's own fonts lack. HeadingLineHeight goes with it, for
	// letters that need more room (schema 29).
	Font              string `json:"font,omitempty"`
	HeadingLineHeight string `json:"headingLineHeight,omitempty"`
}

// LanguageStyles lists the languages with a font or heading spacing of their own.
func (d Document) LanguageStyles() []ContentLocale {
	if d.languageStyles != nil {
		return d.languageStyles
	}
	var out []ContentLocale
	if d.Site != nil {
		for _, locale := range d.Site.Locales {
			if locale.Font != "" || locale.HeadingLineHeight != "" {
				out = append(out, locale)
			}
		}
	}
	return out
}

var headingLineRe = regexp.MustCompile(`^[0-9](\.[0-9]{1,2})?$`)

func (d Document) DefaultContentLanguage() string {
	if d.Site != nil && d.Site.Language != "" {
		return d.Site.Language
	}
	return "en"
}

func (d Document) alternateLocale(tag string) (ContentLocale, bool) {
	if d.Site != nil {
		for _, locale := range d.Site.Locales {
			if strings.EqualFold(locale.Tag, tag) {
				return locale, true
			}
		}
	}
	return ContentLocale{}, false
}

// nativeNames are the languages Studiora can name in their own words. A
// design names its added languages itself, but not its main one.
var nativeNames = map[string]string{
	"ar": "العربية", "bn": "বাংলা", "cs": "Čeština", "da": "Dansk", "de": "Deutsch",
	"ee": "Eʋegbe", "el": "Ελληνικά", "en": "English", "es": "Español", "fa": "فارسی",
	"fi": "Suomi", "fr": "Français", "ha": "Hausa", "he": "עברית", "hi": "हिन्दी",
	"hu": "Magyar", "id": "Bahasa Indonesia", "it": "Italiano", "ja": "日本語", "ko": "한국어",
	"nl": "Nederlands", "no": "Norsk", "pl": "Polski", "pt": "Português", "ro": "Română",
	"ru": "Русский", "sv": "Svenska", "sw": "Kiswahili", "tr": "Türkçe", "uk": "Українська",
	"ur": "اردو", "vi": "Tiếng Việt", "yo": "Yorùbá", "zh": "中文",
}

// LanguageName is what visitors read for one of the design's languages: the
// name the design gives it, else its own name, else its tag.
func (d Document) LanguageName(tag string) string {
	if locale, ok := d.alternateLocale(tag); ok && locale.Label != "" {
		return locale.Label
	}
	primary, _, _ := strings.Cut(strings.ToLower(tag), "-")
	if name := nativeNames[primary]; name != "" {
		return name
	}
	return tag
}

func (d Document) PageLanguage(p Page) string {
	primary := d.DefaultContentLanguage()
	if p.Language == "" || strings.EqualFold(p.Language, primary) {
		return primary
	}
	if item, ok := d.alternateLocale(p.Language); ok {
		return item.Tag
	}
	return p.Language
}

func (d Document) PageDirection(p Page) string {
	if locale, ok := d.alternateLocale(d.PageLanguage(p)); ok {
		return locale.Direction
	}
	if d.Site != nil {
		return d.Site.Direction
	}
	return ""
}

// PageRoute is a slash-terminated public site-relative path, without a
// leading slash. The primary home page is represented by an empty path.
func (d Document) PageRoute(p Page) string {
	if p.Home {
		return ""
	}
	language := d.PageLanguage(p)
	if !strings.EqualFold(language, d.DefaultContentLanguage()) {
		prefix := strings.ToLower(language) + "/"
		if primary, ok := d.Page(p.TranslationOf); ok && primary.Home {
			return prefix
		}
		if p.Address != "" {
			return prefix + p.Address + "/"
		}
		return prefix + p.Slug + "/"
	}
	return p.Slug + "/"
}

// ContentAlternates lists real authored members of the translation group,
// with the primary page first, then the document's page order. Never
// synthesize a translated page. Preview may include drafts.
func (d Document) ContentAlternates(p Page, includeDrafts bool) []Page {
	root := p.ID
	if p.TranslationOf != "" {
		root = p.TranslationOf
	}
	included := func(p Page) bool { return includeDrafts || p.Status == PagePublished }
	var pages []Page
	if primary, ok := d.Page(root); ok && included(primary) {
		pages = append(pages, primary)
	}
	for _, candidate := range d.Pages {
		if candidate.TranslationOf == root && included(candidate) {
			pages = append(pages, candidate)
		}
	}
	return pages
}

func (v *validator) localizedPages() {
	primary := strings.ToLower(v.doc.DefaultContentLanguage())
	locales := map[string]ContentLocale{}
	if v.doc.Site != nil {
		for i, locale := range v.doc.Site.Locales {
			at := fmt.Sprintf("site.locales[%d]", i)
			tag := strings.ToLower(locale.Tag)
			if !langRe.MatchString(locale.Tag) {
				v.add(at+".tag", "language must be a tag like fr-CA, got %q", locale.Tag)
			}
			if _, exists := locales[tag]; exists || tag == primary {
				v.add(at+".tag", "duplicate locale %q", locale.Tag)
			}
			locales[tag] = locale
			if (locale.OnPage || locale.Hidden) && v.doc.Schema < TranslationSchemaVersion {
				v.add(at, "a language on the page requires schema %d", TranslationSchemaVersion)
			}
			if locale.Hidden && !locale.OnPage {
				v.add(at+".hidden", "only a language on the page can be prepared out of sight")
			}
			if (locale.Font != "" || locale.HeadingLineHeight != "") && v.doc.Schema < TranslationSchemaVersion {
				v.add(at, "a font for one language requires schema %d", TranslationSchemaVersion)
			}
			if locale.Font != "" && !slices.ContainsFunc(v.doc.Tokens.Fonts, func(f Font) bool { return f.Slug == locale.Font }) {
				v.add(at+".font", "unknown font %q", locale.Font)
			}
			if locale.HeadingLineHeight != "" && !headingLineRe.MatchString(locale.HeadingLineHeight) {
				v.add(at+".headingLineHeight", "must be a number like 1.25, got %q", locale.HeadingLineHeight)
			}
			if strings.TrimSpace(locale.Label) == "" {
				v.add(at+".label", "a visitor-facing label is required")
			}
			if locale.Direction != "" && locale.Direction != "ltr" && locale.Direction != "rtl" {
				v.add(at+".direction", `direction must be "ltr" or "rtl", got %q`, locale.Direction)
			}
		}
	}
	type groupLocale struct{ root, language string }
	used := map[groupLocale]bool{}
	for _, page := range v.doc.Pages {
		at := "page:" + page.ID
		language := strings.ToLower(v.doc.PageLanguage(page))
		if language != primary {
			if _, ok := locales[language]; !ok {
				v.add(at+".language", "%q is not a configured locale", page.Language)
			}
			if page.Home {
				v.add(at+".home", "the site's home flag is reserved for the primary-language page")
			}
		} else if reserve, ok := locales[page.Slug]; ok && !page.Home {
			v.add(at+".slug", "%q is reserved for the %s locale", page.Slug, reserve.Tag)
		}
		if page.TranslationOf == "" {
			continue
		}
		parent, ok := v.doc.Page(page.TranslationOf)
		if !ok || parent.TranslationOf != "" || !strings.EqualFold(v.doc.PageLanguage(parent), primary) {
			v.add(at+".translationOf", "must reference a primary-language page")
			continue
		}
		if language == primary {
			v.add(at+".language", "a translated page needs an alternate locale")
		}
		if page.Status == PagePublished && parent.Status != PagePublished {
			v.add(at+".translationOf", "the primary page must be published before assigning a published translation")
		}
		key := groupLocale{parent.ID, language}
		if used[key] {
			v.add(at+".translationOf", "%q already has a translation in %s", parent.ID, v.doc.PageLanguage(page))
		}
		used[key] = true
	}
}
