# Phase 5E: rows, columns and grids, all 21 story states

Audit 17 Dec, 01:34 UTC. The numbers below are user stories within Phase 5E (not milestones or sprints). Catalog labels are historic starting points. Scope and adapter evidence matter: “Partial” includes verified authoring with a deliberate native fallback or behavior without the complete requested interaction. These results do not turn the whole phase or private alpha green.

| ID | State | Verified slice / what is left |
|---|---|---|
| DEV-ROW-01 | Partial | A row grows safely through its count controls; the explicit contextual Add before/after and on-canvas edge buttons need a direct case. Keep authored width decisions explicit, max 12 and a single undo. |
| DEV-ROW-02 | Partial | Named stack/row creating exists. Do not infer that adding above/below safely wraps an existing row at its exact position without dropping anchors or styles. |
| DEV-ROW-03 | Not started for generic columns | An image/text ratio drag is separate evidence (DEV-SEC-05), not a separator drag in arbitrary rows. Plan typed widths, adjacent total, snapping, Alt bypass and one history entry. |
| DEV-ROW-04 | Partial | #50 proves numeric/step counts, explicit Apply, and safe populated shrink through real browsers. Wider fallback/layout audit remains. |
| DEV-ROW-05 | Partial | #49/#50 prove merge, choosing a destination, explicit deletion, Cancel and one Undo. Native adapter equivalence remains bounded by their typed layouts. |
| DEV-ROW-06 | Partial | Current rows support equal shares/percentage width presets. A single model with fixed/share/fit/fill and per-header indication remains unproven. |
| DEV-ROW-07 | Partial | Real tests move a block within/between Outline and canvas; a column-specific across-row operation with structural placement and width rebalancing is different acceptance. |
| DEV-ROW-08 | Partial | General duplicate exists in command surface; exact row copy and explicitly empty skeleton must be proved as distinct shortcuts/actions before calling it done. |
| DEV-ROW-09 | Partial | [Combined local candidate](dev-row-09-grid-gaps-combined-proof.md) covers linked/split spacing, saved repeatable layout, row/column/on-focus/hover guides, scriptless visitor, stacked guest WordPress and theme-only Drupal. Hosted draft still pending; all supported target and per-device Inspector expectations are not assumed. |
| DEV-ROW-10 | Not started | 12×12 editable grid proves existing cells, not corner drag spans or collision/reflow feedback. |
| DEV-ROW-11 | Not started | No named-track-area editor and tested per-device assignment established. Preserve HTML source order when designed. |
| DEV-ROW-12 | Not started | Responsive fixed track configuration is not adaptive auto-fit from a minimum card width. |
| DEV-ROW-13 | Not started for authoring grid | Gallery layouts have separate scopes. Generic masonry needs stable reading order and gaps. |
| DEV-ROW-14 | Partial | Existing per-item alignment/reset controls are wired in Inspector; all targets and verification of a centered column against mixed siblings remain distinct. |
| DEV-ROW-15 | Not started | Some exporters deliberately fall back to editable native Groups; that is not a reversible accessible data-table conversion. |
| DEV-ROW-16 | Partial | Existing mobile stack/native controls and verified #61 responsive column separators preserve logical stacking; separate keep/scroll/2-up choice coverage not established. |
| DEV-ROW-17 | Partial | Existing image/text placement and default mobile flows are separately tested. One explicit all-alternating-rows policy switch is not verified. |
| DEV-ROW-18 | Partial | User-selectable rulers/grid guides exist. Responsive site-wide 12/8/4 track profiles, safe snapping and persistence need exact evidence. |
| DEV-ROW-19 | Partial | Equal-width row presets exist. Multi-selection and explicitly copy/distribute widths to just that selection are not established. |
| DEV-ROW-20 | Not started | Spreadsheet-to-grid/data-table paste flow and accessible header-choice acceptance are separate. |
| DEV-ROW-21 | Not started | Parent-linked nested tracks and safe native fallback not verified. |

**Next Must after the current queued scope: DEV-ROW-01.** Isolate direct add-before/after from dragging or cross-row width changes. Establish the shared operation for keyboard and edges first. Preserve existing children, source order, ids/anchors, alignment and Undo. Before committing a styled width row, decide and explain how to reserve space without silently replacing authored widths. Equal-width rows must not require opening a width editor; mixed or unsupported sizing needs a clear recoverable path rather than an invisible overflow. Verify first/middle/last, max count, mobile, RTL, roundtrip and real native adapter acceptance. Row-above/below and generic resize are separate Must slices.
