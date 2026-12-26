# Studiora

A visual builder for websites, themes and plugins: pages on the left, a large
canvas in the middle, and settings on the right that follow whatever you
select. A design is built once in a CMS-neutral format and exported for the
CMS you need. WordPress block themes and static HTML are the primary targets.
You can also export a [WooCommerce storefront theme](docs/WOOCOMMERCE-EXPORT.md)
or a [Drupal website or theme](docs/DRUPAL-EXPORT.md). These are export targets, not
separate live environments inside Studiora. Joomla remains on the
[roadmap](docs/ROADMAP.md).

**Start a site.** Open **New Project**, name the website and choose where
its folder will go. The default is a blank website with WordPress for preview.
Open **Platform and starter** to change either one, then choose **Create and open
editor**. In server mode, the path is a folder on the computer running Studiora,
not necessarily the one showing the browser.

Each project builds one of three things, for a home CMS chosen in New Project:

| Kind | You build | Export |
|---|---|---|
| **Website** | the design plus pages and menus | a theme for any supported CMS (content export: M3) |
| **Theme only** | a reusable design | a theme for any supported CMS |
| **Plugin only** | code for one CMS (WordPress blocks first) | a plugin for that CMS only |

Why plugins are different: a design describes *what the site looks like*, and
every CMS can express that. A plugin is *code written against one CMS's
hooks*, so it cannot be converted automatically. A visual, CMS-neutral plugin
model is planned (M10).

## Quick start

Prerequisites: Go 1.26.12+, [Wails 3](https://v3.wails.io), Bun, PHP (lint
only), Docker (fresh-site verification only), and **Node.js 24.18+** for the
WordPress live preview (WordPress Playground).

```sh
wails3 task check          # every fast check: Go, frontend, PHP
wails3 task dev            # desktop app with hot reload
wails3 task verify:fresh   # prove WordPress exports install on a stock WordPress (Docker)
```

## Repository map

| Path | What it is |
| --- | --- |
| `main.go`, `internal/` | Go core: domain (neutral design, projects, exports), application, ports, adapters (one per CMS target), Wails presentation |
| `frontend/` | The app UI: project list and Studio, in one window |
| `starters/` | Neutral design starters (`designs/`) and per-CMS plugin starters (`plugins/<cms>/`) |
| `internal/adapters/targets/<cms>/` | One adapter per CMS. WordPress also embeds its companion plugin for local previews (`companion/`) |
| `tests/fresh/` | Installs exported themes and plugins on a stock WordPress in Docker |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [roadmap](docs/ROADMAP.md), [status](docs/STATUS.md), [decisions](docs/adr/), [contracts](docs/contracts/README.md) |

Read [AGENTS.md](AGENTS.md) before changing anything. See the
[release-readiness report](docs/RELEASE-READINESS.md) for editor behavior,
verification and supported environments.

## Licence

Copyright (C) 2026 Elcomware.

Studiora is free software under the [GNU Affero General Public License,
version 3](LICENSE) (`AGPL-3.0-only`). You may use, study, change and share
it. If you share a changed version, or let people use one over a network, you
must offer them its source code under the same licence.

**What you make with Studiora is yours.** As an additional permission under
section 7 of that licence, code that Studiora copies into a website, theme or
plugin you export may be used, changed and shared on any terms you choose.
Exported files with their own licence notice keep it: WordPress plugin code,
for example, is GPL-2.0-or-later.

Icons, photographs and other third-party material keep their own licences,
listed in [docs/THIRD-PARTY.md](docs/THIRD-PARTY.md).
