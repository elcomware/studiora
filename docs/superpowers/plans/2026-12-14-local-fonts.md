# Bundled Local Fonts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Use locally licensed font faces in both exports without loading a remote font service.

**Architecture:** Add one optional source to a neutral font token. Keep the CSS fallback stack, use a deterministic family name, and report a missing source instead of writing a dead font URL.

**Tech Stack:** Go 1.26, WOFF2, CSS font faces, WordPress theme.json.

**Spec:** docs/contracts/local-fonts.md.

- [x] Verify the real file format, file-size limits and references before accepting uploads or deleting an in-use face.
- [x] Prove both consumers render a local font using exported bytes and do not create remote font URLs. If its source is missing, preserve the default stack and warn.
- [ ] Add a local-only picker to existing font token rows. Verify upload, selection, persistence, fallback, and native WordPress and static loading.

Local evidence: Chromium loaded the original fixture through the canvas, then returned to system fonts; WordPress 7.2 Playground rendered its native font face and served the identical WOFF2 bytes. Full pinned and stock gates remain open.
