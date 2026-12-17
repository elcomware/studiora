# Expanded writer WebKit baseline comparison
Re-ran the same standalone WebKit 27.2 config and original Canvas writing spec against unchanged exact Grid/Data predecessor fce56d5ed9046111c30a94b4b33e9894f9b01f2e.

- Exact old predecessor: old expanded paragraph apply/discard passed; same three old inline cases failed (direct editable attribute on H1, locator timeout in mobile caret case, direct editable fill of H1).
- Exact staged writer product 04baef1884775acf025b98d9492f205e8c93e148: prior expanded case passed and new held-chunk cancel/reopen case also passed; same three old inline cases failed in that broader optional standalone engine sweep. No new fail introduced in this comparison. Actual local Chromium all 22 targeted writing/close/save/recovery cases passed at final staged tree. Hosted exact Chromium, actual native Wails and all other gates are still required; no global standalone WebKit or native/manual completion claim.
