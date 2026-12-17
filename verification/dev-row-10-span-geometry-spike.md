# DEV-ROW-10 geometry spike – preserve authored reading order

Unapplied and unreleased. Four isolated Vitest cases after expected red. Existing fixed positions remain anchors; previously authored content can only move forward to available coordinate slots, with stable sequence and an explicit preview of every displacement. Reject pinned overlaps, impossible fits, corrupt dimensions or reordered pinned content. Shrinking a previously valid footprint releases empty slots without reset. This is not a persisted document shape, adapter renderer or UI; those need version/save/export tests and native fallback. DEV-ROW-21 depends on actual multi-track parent spans.

## occupancy.ts

```ts
// Geometry only; no design mutation and no reliance on CSS dense packing.
type Size = { columns: number; rows: number };
type Span = Size & { at: number };
type Move = { from: number; to: number };
type SpanPlan = { covered: number[]; moves: Move[] };

const inRange = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;

function footprint(grid: Size, { at, columns, rows }: Span): number[] | null {
  const row = Math.floor(at / grid.columns), col = at % grid.columns;
  if (!inRange(at, 0, grid.columns * grid.rows - 1) || !inRange(columns, 1, grid.columns - col) ||
    !inRange(rows, 1, grid.rows - row)) return null;
  return Array.from({ length: columns * rows }, (_, i) => at + Math.floor(i / columns) * grid.columns + i % columns);
}

export function planGridSpan(grid: Size, anchor: number, size: Size, authored: readonly number[],
  spans: readonly Span[]): SpanPlan | null {
  if (!inRange(grid.columns, 1, 12) || !inRange(grid.rows, 1, 12)) return null;
  const limit = grid.columns * grid.rows;
  const proposed = footprint(grid, { at: anchor, ...size });
  if (!proposed || authored.some(at => !inRange(at, 0, limit - 1)) || new Set(authored).size !== authored.length) return null;
  const before = new Set<number>(), retained = new Set<number>(), fixed = new Set<number>([anchor]);
  const content = new Set(authored);
  for (const span of spans) {
    const where = footprint(grid, span);
    if (!where || where.some(at => before.has(at) || (at !== span.at && content.has(at)))) return null;
    where.forEach(at => before.add(at));
    if (span.at !== anchor) {
      fixed.add(span.at);
      where.forEach(at => retained.add(at));
    }
  }
  if (proposed.some(at => retained.has(at))) return null;
  proposed.forEach(at => retained.add(at));

  const moves: Move[] = [];
  const sequence = [...new Set([...authored, ...fixed])].sort((a, b) => a - b);
  let final = -1;
  for (const from of sequence) {
    if (fixed.has(from)) {
      if (from <= final) return null;
      final = from;
      continue;
    }
    let to = Math.max(from, final + 1);
    while (to < limit && retained.has(to)) to++;
    if (to >= limit) return null;
    if (to !== from) moves.push({ from, to });
    final = to;
  }
  return { covered: proposed.slice(1), moves };
}
```

## occupancy.test.ts

```ts
import { expect, it } from "vitest";
import { planGridSpan } from "./occupancy";

it("flows covered cells forward with original reading order, never resetting fixed locations needlessly", () => {
  const result=planGridSpan({columns:3,rows:3}, 0, {columns:2,rows:2}, [0,1,2,4,8], []);
  expect(result).toEqual({covered:[1,3,4],moves:[{from:1,to:2},{from:2,to:5},{from:4,to:6}]});
});
it("does not reorder content around fixed spans or fit an overfull grid", () => {
  expect(planGridSpan({columns:3,rows:3},0,{columns:2,rows:2},[0,1,2,5],[
    {at:5,columns:1,rows:2},
  ])).toBeNull();
  expect(planGridSpan({columns:3,rows:2},0,{columns:2,rows:2},[0,1,2,5],[])).toBeNull();
});
it("does not overlap existing spans and rejects corrupt geometry", () => {
  expect(planGridSpan({columns:3,rows:3},0,{columns:2,rows:2},[0,4],[
    {at:4,columns:2,rows:1},
  ])).toBeNull();
  expect(planGridSpan({columns:3,rows:2},2,{columns:2,rows:1},[],[])).toBeNull();
  expect(planGridSpan({columns:3,rows:2},1,{columns:2,rows:1},[9],[])).toBeNull();
  expect(planGridSpan({columns:3,rows:2},1,{columns:2,rows:1},[1,4],[
    {at:0,columns:2,rows:1},
  ])).toBeNull();
});
it("can shrink a valid span without moving content and releases its old footprint", () => {
  expect(planGridSpan({columns:3,rows:2},0,{columns:1,rows:1},[0,2,5],[
    {at:0,columns:2,rows:2},
  ])).toEqual({covered:[],moves:[]});
});
```
