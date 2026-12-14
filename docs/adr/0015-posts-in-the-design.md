# 0015: Posts are designed with template nodes; their content stays in the CMS

**Status.** Proposed (schema batch S7, contract §2.8; plan R19).

**Context.** The atlas styles posts, archives, breadcrumbs and widgets
(screens 15, 17, 23, 24, 30, 32). Studiora's design holds pages and the
site's look; posts are content the site owner writes in the CMS, and
theme and content stay separate (ADR 0005). A theme must still decide how a
post, a list of posts and their parts look, on any CMS.

**Decision.**

- **Templates by ID.** `single` lays out one post; `archive` lists posts
  (category, date, author and search lists); `index` stays the fallback.
  A target maps them to its CMS (WordPress `single.html`, `archive.html`).
- **Template-only nodes** describe posts without holding any:
  `post-list` (the loop: `count`, `layout` list or grid, `columns`,
  `source` current or latest) whose children are the look of one post;
  post fields `post-title`, `post-date`, `post-author`, `post-excerpt`,
  `post-image`, `post-categories`, `post-read-more`, valid inside a
  `post-list` or anywhere in the `single` template; and `pagination`.
- **`breadcrumbs`** may go in templates and parts, not pages.
- **Mega menu** is a menu `submenu` value, `mega`: a top-level item's
  submenu opens as a wide panel of columns.
- **Element defaults** gain `widget`, `widget-title`, `post-title`,
  `post-title:hover`, `post-meta`, `breadcrumbs` and `pagination`, so the
  atlas's widget and post colours are design tokens like the rest.
- **The canvas shows sample posts.** Targets draw post fields from a fixed,
  CMS-neutral set of sample posts in preview mode, so the design is
  visible before any content exists. Exports never ship the samples.

**Consequences.** No post content enters `design/site.json`. A CMS without
posts reports the post nodes in `Compatibility()`. A contact form is a
separate decision (M6): it needs a server, which a theme alone cannot be.
