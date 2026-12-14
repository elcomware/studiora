# WordPress Content Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Move the designed site's editable pages, nested menus and supported media to stock WordPress, independently from the installable theme.

**Architecture:** Generate native WXR and local media bytes in the pure WordPress target. Reuse the block compiler for pages and navigation, and leave the live preview protocol unchanged.

**Tech Stack:** Go 1.26, encoding/xml, WordPress Importer, WP-CLI, Docker test harness.

**Spec:** docs/contracts/wordpress-content.md and ADR 0005.

## Global Constraints

No theme activation side effects, companion or WordPress core changes. Preserve drafts and explicit page templates without publishing sample posts. Report files that cannot be stock WordPress attachments.

## Tasks

- [ ] First write a failing site compile test that parses the WXR, checks draft/published, custom template meta, exact native blocks and nested navigation links, image upload URL, byte-identical native media, and excluded preview data. Assert the theme and live payload are different artifacts.
- [ ] Add a deterministic `compilePortableContent(ports.Source) (export.Bundle, error)` in `internal/adapters/targets/wordpress/wxr.go`. Build local attachment URLs only for known upload types and carry other theme assets through existing theme patterns. No downloads or DB in Compile.
- [ ] Wire only non-live website projects to portable compilation; update ExportAs and target coverage tests without weakening existing comparisons. Explain WordPress Reading or menu attachment steps in the generated README.
- [ ] Add to the stock fixture: install the theme without the companion, import a content bundle with WP-CLI local media and URL remapping, verify public content and nested menu, draft not public, original site records retained, real Media Library attachment served, and default home unchanged until explicitly configured. Keep the handoff row open until this passes.
