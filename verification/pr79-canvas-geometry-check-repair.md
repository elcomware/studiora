# PR #79: canvas geometry check after a save

2026-12-17 UTC. The original source run (49997553267) passed 179 browser scenarios plus two strict performance checks. The PR-context run (49997599547, job 154117879036) passed both spreadsheet scenarios and 178 browser scenarios total but failed the existing guide-snap check after “All changes saved”: the locator's bounding box was null at column-pair-resize.spec.ts:190/204. Neither the failing spec nor the canvas/resize code had changed from main. The old PR is not an exact green candidate, and its failed run was not retried.

The save acknowledgement and canvas response are independent. The canvas refuses resize controls against stale design geometry and remounts a measured handle after applying the real fresh canvas. In a disposable browser run, holding only the real canvas POST until after the saved badge reproduced the intermediate state: the saved badge was visible while the handle count was zero, and the old geometry predicate could not produce a result. A locally diagnostic-only route hold is not included in the candidate.

The test now polls the host overlay for one measured handle rather than dereferencing the box during remount. A missing or zero-width handle satisfies neither snap nor bypass assertions. All existing physical checks stay: move to guide within 1px, Alt displacement greater than 2px, release Alt and snap back, save aligns to guide, one Undo returns to the initial boundary within 1px. No production code, fixed sleep, retry policy, workflow, number of scenarios, or numeric threshold changed.

Real Chromium 158 against the actual local Go bridge: with a temporarily gated actual canvas request, both checks rejected the missing handle, then the freshly rendered geometry and Undo passed (10/10 including grid and spreadsheet). Clean exact candidate without diagnostic routing: registration and those same 10 tests passed; strict performance 2/2. This does not replace the full hosted gate.

New blob b959731c8f63050f062d52c5f757bc845f2f1b64. Repaired #79 d494671ea76c5c6e2ff1530c3a7e76eb755049a8, tree 7de1781a1f72469180cd015c0eb36afd0972449e, fast-forward child of 008fb4842bedf8331411173c0339c8eb82be77e9; earlier source child of unchanged main 4453f4be075c32f832317644680e564538ac95dd. The exact old-to-new Git change was independently verified as the one browser spec. No merge. No installer release.

Three staged product trees carry that one spec blob forward (independent public recursive Git tree comparisons found no other changed non-tree entry):
- Grid ↔ semantic Table: fce56d5ed9046111c30a94b4b33e9894f9b01f2e → eb3941ffd119daf420b0ba72220ef8e414b88cf6.
- Expanded Writer: 04baef1884775acf025b98d9492f205e8c93e148 → 7b10443b637a7e9fa3723d29de3cd94c85d562de.
- Saved section library: e1c35be81927d2fab9bd0b58f3f095e8cb12d460 → 84cd2bb4a380860e8311d9cc29777c71e3841c78.

Keep the staged source-only queue and require all rebuilt exact gates before accepting each candidate.
