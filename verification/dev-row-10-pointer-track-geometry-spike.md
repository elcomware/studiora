# DEV-ROW-10 pointer geometry spike (not applied, not released)

On a host-captured trailing corner, derive track coordinates once only from real computed columns/rows/gaps (not authored guesses). Convert host deltas by canvas scale, mirror inline RTL, and snap past the midpoint of a gap. Refuse collapsed, unmeasurable, unsupported, or mismatched tracks. The already verified keyboard action remains available in responsive fallback. This function is geometry only: never commits, moves content or wires pointer events. Three expected red failures before implementation; four green cases. Tests below use Vitest 5.1.2. Actual host overlay, RTL zoom/device transforms, release/cancel, failure/move confirmation and unchanged stock target format must be checked in a separate slice.

Follow the existing ColumnPairHandles pointer-capture and filtering pattern; reuse validated grid placement review and atomic command. Require horizontal writing, logically ordered numeric pixel tracks and exact grid extent; capture in the host for scriptless WebKit, clear on Escape/lost pointer/canvas recreation/scroll/zoom or stale model, and never call autosave during pointermove. After a drag that would move authored items, route to the same explicit keyboard-review dialog using the proposed dimensions (Cancel remains safe). Firefox or custom writing-mode behavior is not proven. No product-source refs.

## Temporary spanPoint.ts
```ts
type Point = { x: number; y: number };
type Size = { columns: number; rows: number };
type Frame = { width: number; height: number; scale: number; direction: "ltr" | "rtl";
  columns: number[]; rows: number[]; columnGap: number; rowGap: number };

function measuredEnds(tracks: number[], gap: number, limit: number, extent: number): number[] | null {
  if (!Number.isInteger(limit) || limit < 1 || limit > 12 || tracks.length !== limit ||
      !Number.isFinite(gap) || gap < 0 || !Number.isFinite(extent) || extent <= 0 ||
      !tracks.every(track => Number.isFinite(track) && track >= 1)) return null;
  let position = 0;
  const ends = tracks.map(track => { position += track; const end = position; position += gap; return end; });
  // Fractional CSS pixels are rounded differently by engines. Wrong track
  // counts or a material mismatch indicate a custom or collapsed layout.
  return Math.abs(ends[limit - 1] - extent) <= 2 ? ends : null;
}

function axis(ends: number[], gap: number, start: number, count: number, delta: number): number | null {
  const last = start + count - 1;
  if (!Number.isInteger(count) || count < 1 || last >= ends.length) return null;
  const to = ends[last] + delta;
  const cell = ends.findIndex((end, i) => i >= start && to <= end + gap / 2);
  return (cell < 0 ? ends.length - 1 : cell) - start + 1;
}

export function spanAtGesture(frame: Frame, grid: Size, anchor: number, start: Size, delta: Point): Size | null {
  const xs = measuredEnds(frame.columns, frame.columnGap, grid.columns, frame.width);
  const ys = measuredEnds(frame.rows, frame.rowGap, grid.rows, frame.height);
  if (!xs || !ys || ![delta.x, delta.y, frame.scale].every(Number.isFinite) || frame.scale <= 0 ||
      !Number.isInteger(anchor) || anchor < 0 || anchor >= grid.rows * grid.columns) return null;
  const columns = axis(xs, frame.columnGap, anchor % grid.columns, start.columns,
    delta.x / frame.scale * (frame.direction === "rtl" ? -1 : 1));
  const rows = axis(ys, frame.rowGap, Math.floor(anchor / grid.columns), start.rows, delta.y / frame.scale);
  return columns && rows ? { columns, rows } : null;
}
```

## Temporary spanPoint.test.ts
```ts
import { expect, test } from "vitest";
import { spanAtGesture } from "./spanPoint";
const frame = { left: 25, top: 50, width: 320, height: 142, scale: 1, direction: "ltr" as const,
  columns: [100, 90, 110], rows: [50, 80], columnGap: 10, rowGap: 12 };
const grid = { columns: 3, rows: 2 };
const one = { columns: 1, rows: 1 };
test("drag keeps the exact span on press and snaps only after the gap midpoint", () => {
  expect(spanAtGesture(frame, grid, 0, one, {x:0, y:0})).toEqual(one);
  expect(spanAtGesture(frame, grid, 0, one, {x:4.5, y:5.5})).toEqual(one);
  expect(spanAtGesture(frame, grid, 0, one, {x:6, y:7})).toEqual({columns:2,rows:2});
});
test("RTL and scaled host-space movements resolve to the same logical span", () => {
  const scaled = {...frame, direction: "rtl" as const, scale: 0.5 };
  expect(spanAtGesture(scaled, grid, 0, one, {x:-3, y:4})).toEqual({columns:2,rows:2});
  expect(spanAtGesture(scaled, grid, 0, one, {x:5, y:-9})).toEqual(one);
});
test("clamps an oversized pull and can return to a single cell without jumping the anchor", () => {
  expect(spanAtGesture(frame, grid, 1, one, {x:1e4,y:1e4})).toEqual({columns:2,rows:2});
  expect(spanAtGesture(frame, grid, 1, {columns:2,rows:2}, {x:-400,y:-200})).toEqual(one);
});
test("rejects responsive fallback and unsupported CSS rather than guessing", () => {
  expect(spanAtGesture({...frame, columns:[150,160]}, grid, 0, one, {x:20,y:0})).toBeNull();
  expect(spanAtGesture({...frame, columnGap:0}, grid, 0, one, {x:20,y:0})).toBeNull();
  expect(spanAtGesture(frame, grid, 5, {columns:2,rows:1}, {x:1,y:0})).toBeNull();
  expect(spanAtGesture(frame, grid, 0, one, {x:Infinity,y:0})).toBeNull();
});
```
