# WordPress Published-Page Preflight Implementation Plan

> Execute in the existing source workflow in small test-first steps. Do not touch protected drafts. Do not build or publish installers from this plan.

**Goal:** Let an author review which explicitly authored collection pages can be located in a real destination WordPress install without changing the destination.

**Architecture:** Add one optional read-only package to the existing portable WordPress content bundle for a narrow multilingual site scope. Existing multilingual WXR identity fields stay byte-for-byte the same. The package previews exact published WordPress IDs and installed links; it neither inserts nor replaces blocks.

**Tech stack:** Go `compilePortableContent` and existing domain projection; embedded PHP via WordPress WP-CLI. Use actual stock WordPress/Polylang rehearsal and existing hosted CI.

**Spec:** [Actual imported identity](dev-lst-17-installed-readonly-preflight-witness.md), [independent ownership test](dev-lst-17-native-snapshot-ownership-witness.md), [shipping scope](pr113-published-page-lists-merged.md).

## Global constraints

- First acceptance is plain WordPress portable **Site**, existing configured multiple languages and known exact Polylang slugs. Studio, Static HTML, re-generation, project/schema, portable target markup, live WordPress deploy, WooCommerce and Drupal support do not change. Monolingual WXR lacks locale identity; retain explicit omission there, do not invent it here.
- Prefer top-level page-body nodes only for this first report. Only published owner pages; the existing domain resolver sets same locale, owner exclusion, Home rule, stable order, item title, optional badge and maximum 24. No hidden restarts, network calls or CMS writes; no read-only flag that can be switched to apply.
- No CLI guessing via slug, title/date, installed page position, or flat/language URLs. Require exact identity meta and expected GUID, unique raw match across states, public published unprotected Page, current configured locale, safe same-origin actual `get_permalink`. Ambiguous/missing/disabled dependencies get honest refusal, not linked substitutes.
- Retain explicit CMS list-output omission because no native block is emitted. No final alpha/M1/installer change.

## Tasks

1. **Manifest selection in Go**
   - [ ] Add `published_page_preflight_test.go` adjacent to `wxr.go`. First failing tests: multilingual Site portable bundle with one top-level published list receives a bounded manifest; no list bundle, only-draft or nested-only collection, monolingual, Live, theme-only, Woo and Drupal do not. Use typed fixtures and check existing WXR bytes and locale plan bytes unchanged from equivalent exports that omit the collection UI node.
   - [ ] Add `published_page_preflight.go`; reuse `design.ProjectPublishedPageList`, existing `localeIdentity`, plan membership and canonical item order. Hook only portable plain WordPress compilation. Read existing Woo target delegation before placing hook and pass an explicit availability option if shared. For a first report, reject invalid/oversized collections instead of silently truncating the manifest; use bounded readable placement references without interpreting them as editable ownership.
   - [ ] Test at least two owners and multiple nodes, owner locale, absent verified identity, translation independence, Home/empty behavior and cap. Run focused Go tests before a broad sweep.
2. **Actual read-only destination check**
   - [ ] Begin with an actual disposable stock import and real Polylang fixture; reuse exact WXR/locale assignment. Red cases: valid French actual installed permalink, unrelated same-slug and same-title/date reused pages, duplicate raw meta (same or separate post), draft, wrong language, absent Polylang and malformed manifest. For stock-without-locales the language is unverified, not guessed. Check no SQL writes during the resolver; before/after exact raw content on all affected records.
   - [ ] Embed PHP runner with authenticated WP-CLI user capability requirement (test negative), strict manifest shape/references and bounded sizes/reads, deterministic output line/status semantics and no update operation. Check installed source owner first; do not offer any resolved row as a replacement list. Reuse exact validated PHP primitives from the witness, not prototype browser code. Normalize origin safely within the verified same-domain scope only.
   - [ ] Document optional staging-only invocation in portable bundle README. Maintain build report's restriction. Re-run exact actual WordPress editor and export fixtures and complete normal CI/native guard before merging source.
3. **Independent later work**
   - [ ] Mutating apply, native editable collection, converter, and CMS parity are outside this slice. Use the archived ownership proof to design a separately approved/verified apply with an exact still-untouched marker and saved payload only; never replace human content.

## Review focus

- Normal WordPress authored site without collections gets identical export artifacts.
- Existing Polylang package may be installed but a locale may be unmapped or page protected; refuse rather than fabricate links.
- Title/date importer deduplication can copy identity metadata into an unrelated existing page, hence GUID is independently necessary.
- Woo may delegate to common WordPress content exporter; do not accidentally leak a feature claim or file there.
- An empty selection is an honest report result; it does not create an empty native list.
