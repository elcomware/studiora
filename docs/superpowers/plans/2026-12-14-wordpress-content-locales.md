# Native WordPress language handoff

Continue M4 without making a multilingual plugin a dependency for
single-language projects. A Studio site's ordinary WXR remains a valid
WordPress import even without Polylang.

1. Carry the authored language, translation-group membership, and a stable
   page identity in the portable export. Use an export-only JSON manifest
   and stable WXR GUIDs (not WordPress numeric IDs, titles, or slugs). Match
   each imported page against both the Studiora marker and its GUID.
2. Bundle a WP-CLI application step for sites that opt in to Polylang.
   It is read-only by default; an administrator must explicitly apply
   the preview. Preflight missing/ambiguous pages, language configuration,
   and existing language or translation conflicts before writing. Apply
   the declared languages and links via public Polylang APIs, and never
   change titles, publication state, reading options, or existing links.
3. Render an authored language switcher with public Polylang frontend
   APIs. Fall back to no switcher if it is not configured; no theme fatal
   errors and no generated language names. WordPress owns URLs and
   document language. Navigation is reviewed on the destination.
4. Verify a real WordPress import with Polylang Free on a disposable
   site, including the English homepage, French translation, draft
   exclusion, an unrelated page, dry-run and a re-run. Include a native
   switcher check on both public pages.

References: [Polylang functions](https://polylang.pro/documentation/support/developers/function-reference/),
[Languages REST API](https://polylang.pro/documentation/support/developers/languages-rest-api/)
and [WP-CLI eval-file](https://developer.wordpress.org/cli/commands/eval-file/).
