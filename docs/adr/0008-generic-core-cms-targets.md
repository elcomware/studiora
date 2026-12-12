# 0008: A CMS-neutral core with one target adapter per CMS

Supersedes [0001](0001-wordpress-first-one-editor.md) and
[0004](0004-studio-opens-in-new-tab.md). Narrows
[0006](0006-block-themes-only.md) to the WordPress target.

**Context.** Studiora will build for WordPress, WooCommerce, Drupal, Joomla,
plain HTML and more. The first design put the editor inside WordPress
(ADR 0001), so everything Studio knew was a WordPress block, template or
`wp_navigation` post. Supporting a second CMS would have meant a second
editor. It also left the hardest problem open: the Site Editor saves edits as
database posts, not theme files (the old M2 "theme sync" risk).

**Decision.**
1. **One neutral design document is the source of truth** for site and theme
   projects: `design/site.json` (tokens, parts, templates, pages, menus, built
   from a small node vocabulary). It lives in the project folder, not in any
   CMS database.
2. **A `Target` port with one adapter per CMS** compiles the design into
   bundles (`ports.Target`: `Info`, `Compatibility`, `Compile`). Compile is
   pure (no filesystem or network), so it is fast, testable and can later run
   as WebAssembly in a web-hosted Studio. Targets register in
   `adapters/targets/registry`; planned CMSs are listed there with the
   milestone that brings them and are shown as unavailable.
3. **One Studio for every CMS**, inside the desktop app's own frontend. Its
   canvas is the HTML target's output in preview mode, served same-origin at
   `/preview/<project>/…`, with `data-studiora` paths for click-to-select. A
   project's **home target** (chosen in New Project) gives it a live preview
   on the real CMS (WordPress through Playground) and its default export.
   "Export as…" offers every target, with a compatibility report first.
4. **Plugins are code for one CMS.** Plugin projects use only their home
   target and never convert. A declarative, CMS-neutral app model (content
   types, fields, settings, roles, blocks) compiled per CMS is future work.
   Hand-written code will always stay with its CMS.
5. The WordPress **companion plugin** shrinks to a status endpoint used on
   local preview sites. Exports never need it.

**Consequences.**
- Adding a CMS means one adapter package and one registry line. The core,
  Studio and the project format stay unchanged. Features one CMS cannot
  express must show up in its `Compatibility` report; they are never dropped
  silently.
- The "theme sync" risk is gone: themes are generated from the design.
  Editing in the CMS's own editor does not flow back into the design. That is
  a deliberate limit, and the docs and UI state it.
- Studio no longer uses `@wordpress/*` packages. The canvas is plain HTML, so
  it cannot show CMS-only rendering (for example, plugin blocks). The live
  preview covers that.
- The manifest moves to schema 2 (`target` and `pins` replace `cms` and
  `wordpress`).
