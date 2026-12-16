# Studiora story-by-story delivery map

The acceptance requirements live in [USER-STORIES](../docs/USER-STORIES.md). This map assigns every story family to a delivery lane rather than treating an implemented core feature as proof of its entire family. The 16 Dec source has **1,114 distinct story IDs** across 21 role sections: 456 Must, 633 Should, 25 Could. Source labels are a historical starting point, not current verified totals. Do not close a story until its own acceptance and the behavior of all applicable targets are evidenced; don't conflate a deliberate fallback with parity. The roadmap and the private alpha gate are separate evidence records.

## Work already under way: Phase 5 and desktop M1
1. Stabilize open authoring issues, then finish the explicit Phase 5 workstream stories in the [follow-up plan](phase-5-follow-up.md): ribbon/command homes, image/text, prefab sections, dividers, portable containers/grid and lists. Keep one scoped draft at a time for integration, record exact commit, evidence and the genuine outstanding part of each story. Authoring work already demonstrated on main (layout labels, Add page in ribbon, outline search, footer) does not get rebuilt.
2. **M1:** perform one uninterrupted native acceptance journey in an isolated workspace, not a concatenation of several tests. Open the actual installed app on a platform with its supported preview runtime. Start with no project, use its real folder chooser, create a small site and menu, edit/save/reopen from the GUI, start preview and read real WordPress at its generated loopback address. Confirm the changed heading and menu navigation, export both WordPress and static files, open the static export, install/import the WordPress export on a disposable stock WordPress, stop preview and verify no child runtime survives. Record exact source and installer hashes, runtime versions, screenshots or command receipts, and the platform. Retain the distinct manual acceptance requirement until actually conducted manually; scripted native and browser checks remain independent evidence. Do not restart the owner's existing shared preview or write to a project folder that is not disposable.
3. Private alpha: re-run both actual installers on the final accepted source; passing an earlier package does not certify later code. Verify delivery hashes and restricted access before saying it was delivered. No release, public installer, or charges.

## Coverage lanes

| Story family | IDs | Primary delivery lane and dependencies |
|---|---:|---|
| Developer (DEV) | 420 | Phase 5 editor stories first; then M2 editing/responsive and testing, M2b plugin authoring, M3 content/export, M10 data collections/modules, M11 device and distribution. |
| CMS adapter (ADP) | 47 | Phase 2 portability baseline, then M3/M4 export contracts and per-CMS acceptance; M7–M10 individual native targets and app adapters. |
| Designer (DSN) | 60 | M2 and M4 tokens, typography, spacing, image handling and accessibility; add motion and integrations on top of the stable design model. |
| Everyday builder (JOE) | 75 | M1 start/build/preview/export first, M2 daily editing, M4 discoverability and accessibility, then supported M11 publishing and device journeys. |
| Editor (EDT) | 42 | M2/M3 editorial workflows, draft/preview, revisions and published export; M10 for collections, permissions and collaboration. |
| Marketer (MKT) | 31 | M4 SEO/privacy/consent and measurement; M6/M10 for integrations and forms that need them. |
| Shop owner (SHP) | 29 | M7 editable theme and store journeys before live fulfilment or payment integrations; never perform real orders/payments as tests. |
| Shopper (BUY) | 14 | M7 real guest browse/cart/checkout, then account/order journeys on explicitly supported providers using test fixtures. |
| Visitor (VIS) | 38 | M4 responsive, performant and accessible journeys; M6/M7/M10 for forms, stores, events, courses and bookings. |
| Accessibility (ACC) | 23 | Phase 3 authoring baseline, then permanent M4 editor and exported-site checks, by device and supported target. |
| Site member (MEM) | 12 | M10 accounts and permissions before gated content, form history and account preferences. |
| Site admin (ADM) | 30 | M4/M6 configuration and language defaults, then M10 identity/roles/audit and multisite where applicable. |
| Server operator (OPS) | 43 | M1 start/stop/offline, M11 packaging/first run, then backup, updates, runtime health, deployments and security boundaries. |
| Agency/freelancer (AGY) | 18 | Stable M2/M3 handoff/templates, M10 shared projects and M11 authenticated multi-client delivery and operations. |
| Client (CLI) | 11 | Reliable editable handoff, then M10 review/approvals/access and role-specific workspace. |
| Extension/theme maker (EXT) | 31 | M2b/M5/M10 documented extension, icon and theme APIs; marketplace and account features follow supported authoring/distribution. |
| Translator (TRN) | 16 | M4 interface vs content language, then M3/M4 verified native multilingual export and M10 translated content workflows. |
| Support (SUP) | 10 | M1/M11 diagnostics first, then reproducible help, support and data-minimal recovery tooling. |
| Business owner (OWN) | 16 | M11 readiness first; licensing, paid services and marketplace are later scoped decisions, not implicit authorization. |
| Core engineer (ENG) | 31 | Foundational architecture, serialization and release gates apply throughout; M11 reproducibility/signing and actual installed proof last. |
| Combined roles (MIX) | 117 | End-to-end acceptance composites, scheduled after their constituent lanes; prove the complete journey instead of ticking only individual actions. |

For each ID, the story text remains the source of what it must do. Record **Not started**, **Partial** or **Done with evidence** in the story/ledger, including planned work that doesn't exist yet. Every new scope enters the lane above and inherits its target and acceptance check. If an item needs a product decision, paid integration or an unapproved transfer, leave a named dependency instead of creating an account or weakening the test.
