# #120: Short CTA composition and protection merged

18 December 2026 16:23 UTC. Squash merge of [#120](https://github.com/elcomware/studiora/pull/120) independently verified at main `6729b005ff5fb427d93403882c4250a11565cc58`. Its sole parent is prior main `d943ef348c8616c59f4038d837cb95f19d28ff3d`. GitHub REST independently reports closed/merged, and only the protected drafts #17/#43/#46/#60 remained. Pre-Ready and post-Ready independent Git+REST checks found clean state, exact refs, no CODEOWNERS on either ref, no requested reviewers/teams, no REST reviews/comments, and no GraphQL review threads. The merge used expected head.

| Exact checkout | SHA or run |
|---|---|
| Source head | `a281dc517574544fb9cb93b97c1ec8e2f72c3a71` |
| Actual ordered merge checkout | `6f59f42c250eff13cba2bd49e52c9d1b304ba362` (base then head) |
| Identical source, actual, and accepted main tree | `8c9f2052fa25815ff1bfc2d2f71c4c9bd857c667` |
| Source normal, actual PR normal | `50334048395` and `50334106525`: each 6/6 |
| Actual native and release | `50334106347`: true Wails/WebKit live preview (intentional synthetic-only skip); `50334106364`: Windows/macOS compile and Go/frontend advisories |
| Postmerge exact main | `50337355882` CI and `50337355848` release, in progress as recorded |

Actual PR Chromium `155271664044` independently checked out the merge and passed 222 browser plus two strict performance tests. It includes keyboard Short CTA without unintended writes, safe Hero private parking and RTL grid pointer cancellation. Source browser `155271798872` independently passed 222+2. Actual PR stock `155271664076` and source stock `155271798850` independently checked out their exact commits and passed native Gallery keyboard/focus after image edit/save/reopen and pricing edit/save/reopen in stock WordPress. WooCommerce Gallery is a theme fallback; hydrated guest cart and checkout were exercised without placing an order. Exact locale, Static Nginx, and render fidelity jobs passed in both umbrellas. Actual shipping Windows/macOS packages were not tested by those compile jobs.

The editor's Standard/Short CTA composition is independent from the visual frame. It preserves lead, action and unrelated authored groups and does not automatically remove an authored body. The opt-in private tray parking/restoring is atomic, leaving unsupported bodies available in the document. See the separate [target export witness](dev-sec-10-short-cta-export-probe.md) for precise limits. This closes one section-library slice, not DEV-SEC-10 or Phase 5 in full, and does not close manual M1 or private exact-package gates. No package dispatched or released.
