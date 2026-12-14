# M4: Authored website languages

This is separate from the existing English/French choice for the Studio
interface. A project can stay single-language. Turning on an authored
language does not translate existing text, rename fields or change the
desktop interface.

## Design and compatibility

- Keep the existing `site.language` as the primary public language.
  Optional additional locales describe a language tag, a visitor-facing
  name and direction. Keep the supported tag format compatible with the
  existing design contract and reject duplicate tags ignoring case.
  Do not hard-wire English/French presets into content data.
- A translated page has a unique page ID, a declared alternate locale,
  and optionally refers to one primary page by ID. A primary page can
  have one version per locale. A page can also exist only in a secondary
  language. Reject circular groups and conflicting output routes. Do
  not publish a translation automatically.
- For static export, keep all existing primary paths. Place alternatives
  under lowercase locale prefixes; a version of the home page occupies
  the locale's index. Use native per-document `lang` and `dir` as
  [W3C recommends](https://www.w3.org/International/questions/qa-html-language-declarations.en).
  Link only to actual translations in the visitor language list; a draft
  version appears in the canvas only. Use the same locale-aware URLs for
  assets, site links, SEO and the sitemap.
- Emit reciprocal absolute alternate URLs and a primary fallback only
  for published, indexable alternatives when a public base URL is known,
  following [the alternate-page URL guidance](https://developers.google.com/search/docs/specialty/international/localized-versions).
  Show explicit export compatibility when there is no base URL instead
  of inventing a production domain.
- The first implementation stage applies this contract in HTML, and
  reports any unsupported output in other targets. WordPress/Drupal
  content localization needs distinct fresh-install evidence before the
  app calls those exports multilingual. Keep existing drafts and page
  records independent of uninstalling the Studio.

## Test-first order

1. Add the neutral schema and test default/primary routes, alternate home,
   explicit links, missing references, duplicate groups and collisions.
2. Route through the static renderer, including native links under a
   hosting subfolder, draft exclusion, locale-aware head tags and sitemap
   results; run Chromium verification for desktop and small screens.
3. Add operator controls for locale, translation relationships and
   direction; reuse the existing inspector, native form controls and
   autosave. Leave article text, author-entered names and unrelated page
   data unchanged. Render published and draft language states clearly.
4. Map CMS-native locale features in separately verified exports. Test
   clean and upgraded sites without changing their existing settings.
