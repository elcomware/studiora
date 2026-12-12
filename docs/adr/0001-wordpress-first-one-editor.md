# 0001: WordPress first, one editor

> **Superseded by [0008](0008-generic-core-cms-targets.md).** Kept for history.

**Context.** TemplateToaster pairs a site list, a large canvas and controls
that follow the selected element. It does this as a desktop app that generates
themes for several CMSs. Building that editor twice (web and desktop) or
generating CMS code from our own screens is costly and drifts.

**Decision.** Studio is a WordPress admin page built from WordPress packages.
WordPress renders the canvas and saves native blocks, templates, menus and
styles. The desktop app hosts the same Studio by running WordPress locally. No
other CMS until the WordPress path (create → build → export → fresh install)
is proven.

**Consequences.** Studio follows WordPress's editor packages and release
cadence. The desktop app stays small: project management, a runtime and
export.
