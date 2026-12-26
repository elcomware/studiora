# Architecture decisions

| # | Decision | Status |
|---|---|---|
| [0001](0001-wordpress-first-one-editor.md) | Build the editor inside WordPress first; desktop gives it a home | Superseded by 0008 |
| [0002](0002-wails-react-go.md) | Desktop: Wails 3 + React/TypeScript, Go owns projects and runtime | Accepted |
| [0003](0003-playground-runtime.md) | Local sites run on WordPress Playground CLI behind a port | Accepted (prototype) |
| [0004](0004-studio-opens-in-new-tab.md) | Open Studio is one click into a dedicated tab or window | Superseded by 0008 (one Studio window per project remains) |
| [0005](0005-theme-and-content-export-separate.md) | Theme and content export separately | Accepted |
| [0006](0006-block-themes-only.md) | The WordPress target emits block themes and native blocks only | Accepted (scope narrowed by 0008) |
| [0007](0007-project-kinds.md) | Projects build a website, a theme only, or a plugin only | Accepted |
| [0008](0008-generic-core-cms-targets.md) | CMS-neutral design document; one target adapter per CMS; one Studio | Accepted |
| [0009](0009-browser-shell.md) | The same app also runs as a browser shell (Wails server mode) | Accepted (Studio tab replaced by 0010) |
| [0010](0010-one-window.md) | One window: the project list and Studio take turns; single instance | Accepted |
| [0011](0011-token-styling-defaults.md) | Canvas and live site map design tokens to the same styling roles | Accepted |
| [0012](0012-style-classes.md) | Node styles compile to shared hashed classes (HTML layers, WordPress theme.json custom CSS) | Accepted |
| [0013](0013-slideshow.md) | Slideshows are scroll-snap slides with a shared progressive script | Accepted |
| [0014](0014-wordpress-theme-assets.md) | The WordPress theme ships design assets (image patterns, a theme stylesheet for backgrounds) | Accepted |
| [0015](0015-posts-in-the-design.md) | Posts are designed with template nodes; their content stays in the CMS | Proposed |
| [0016](0016-tool-led-ribbon.md) | The ribbon follows tools, and the selection brings its own tab | Accepted |
| [0017](0017-own-window-bar.md) | Studiora draws its own window bar on Linux and Windows | Accepted |
| [0019](0019-agpl-licence.md) | The app is licensed under the AGPL, version 3; exports belong to their makers | Accepted |
| [0020](0020-signed-add-ons.md) | Add-ons are signed packs whose code runs as WebAssembly | Accepted |
| [0021](0021-languages-on-the-page.md) | A page can hold its words in several languages; targets get one page for each | Accepted |
| [0022](0022-drupal-content-module.md) | A module brings a website's content into Drupal | Accepted |
| [0023](0023-drawn-theme-picture.md) | A theme's preview picture is drawn from the design, in Go | Accepted |
| [0025](0025-drupal-live-preview.md) | Drupal's live preview runs in the WordPress preview's engine | Accepted |
| [0026](0026-light-live-preview.md) | Studiora prepares WordPress itself, once, and previews run with two workers | Accepted |
| [0027](0027-the-app-never-goes-blank.md) | A link, a fault or a stopped page never leaves an empty window that cannot close | Accepted |
