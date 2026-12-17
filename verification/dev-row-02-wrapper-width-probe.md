# DEV-ROW-02: Width ownership probe before adding adjacent rows

02:08 UTC on 17 December 2026. A disposable authoring-design experiment used the actual Studiora Go Static HTML adapter on the real Simple starter, then real Chromium with JavaScript disabled against its exported pages. The compared cases appended an existing typed Columns node and, for wrapped cases, inserted a normal typed vertical Group around that row and one extra blank native row. The original row and child anchors were preserved and occurred exactly once. No product code, branch or user project changed.

| At viewport | Ordinary original / wrapped | Wide original / plain wrapper | Full original / plain wrapper | Full with explicit full-width wrapper |
| --- | --- | --- | --- | --- |
| 390px | 390 / 390 | 390 / 390 | 390 / 390 | 390 |
| 1280px | 720 / 720 | 1200 / 720 | 1280 / 720 | 1280 |
| 1600px | 720 / 720 | 1200 / 720 | 1600 / 720 | 1600 |

No scenario produced horizontal page overflow in this fixture; mobile remained stacked. The ordinary row's bounding positions and flex direction matched before/after. A plain wrapper **would silently narrow authored wide or full rows on desktop**, despite retaining the row's original props. The direct-child selector for the content width exemption no longer sees the row. Keeping the full row property and deliberately propagating the full width to the wrapper restored the original geometry in this static experiment. This does not establish shell, WordPress, region, overlay or advanced CSS equivalence, and the wide carrier was not tested.

Implementation implication: keep the first pure wrapping path scoped to ordinary rows or a safe existing vertical stack. Add actual baseline and wrapped browser measurements before permitting width-sensitive rows. Refuse safely or use a separately proven width carrier for an explicit wide/full row; never silently move/delete the old width, anchor, style or content. DEV-ROW-02 remains planned, not implemented.
