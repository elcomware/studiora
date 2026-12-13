# 0014: The WordPress theme ships design assets through patterns and a theme stylesheet

**Context.** Images uploaded in Studio live in `design/assets/`, and nodes
refer to them as `assets/<name>`. A block theme's templates and parts are
static markup and cannot call PHP. theme.json custom CSS is printed into
the page, so a relative URL there resolves against the page, not the theme.
Hard-coding `/wp-content/themes/<slug>/` breaks on installs with a custom
content folder or in a subfolder. The theme must work on a fresh WordPress
without the companion plugin (ADR 0005).

**Decision.** The theme ships the design's asset files under `assets/`.

- **Images.** An `image` or `site-logo` whose src is an asset becomes a
  theme pattern, `patterns/studiora-asset-<hash>.php`, marked
  `Inserter: no`. The pattern holds the same block, and its src comes from
  `get_theme_file_uri()`. The template, part or live page refers to it
  with `<!-- wp:pattern {"slug":"<theme>/studiora-asset-<hash>"} /-->`. The
  hash covers the block markup, so equal images share one pattern and
  output stays stable.
- **Background images.** Background images from assets (node styles,
  `tokens.body`, `tokens.elements`) go into `studiora-assets.css` at the
  theme root, using the selectors of ADR 0012 and URLs relative to that
  file. A generated `functions.php` loads it on the site and in the editor.
  Both files are written only when a design uses such a background.
- **Compatibility.** Only asset names WordPress cannot ship are reported.
  Studio never produces those names; they mean a hand-edited file.

**Consequences.**
- Asset images render wherever WordPress is installed, with no plugin and
  no settings.
- In the Site Editor an asset image shows as a pattern, which can be
  detached to edit it there.
- Live builds compile the patterns for page images too, so the live
  content bundle can use the same pattern blocks.
- `Target.Compile` stays pure: the bytes come from `Source.Assets`.
