import { formatPath, getNode, parsePath, updateNode, type DNode, type Doc } from "./doc";
import { gridFootprint, readGridPlacement, vacantGridCell } from "./gridPlacement";
import type { GridSize } from "./gridShape";

export type GridSpanRequest = { path: string; grid: DNode; anchor: number; initial?: GridSize };

type Move = { from: number; to: number };
type Rejected = { ok: false; reason: "invalid" | "blocked" | "unchanged" | "stale" };
type Plan = Rejected | { ok: true; node: DNode; moves: Move[] };
export type GridSpanEdit = Rejected | { ok: true; doc: Doc; path: string; moves: Move[] };

export function planGridSpanEdit(grid: DNode, anchor: number, size: GridSize): Plan {
  const before = readGridPlacement(grid);
  if (!before) return { ok: false, reason: "invalid" };
  const footprint = gridFootprint(before.size, { at: anchor, ...size });
  if (!footprint || before.covered.has(anchor) ||
      (size.columns * size.rows > 1 && (grid.props?.imageTextLayout || grid.props?.galleryLayout || grid.props?.pricingData))) {
    return { ok: false, reason: "blocked" };
  }
  const current = before.spans.find(s => s.at === anchor);
  const same = (current?.columns ?? 1) === size.columns && (current?.rows ?? 1) === size.rows;
  if (same && !(current && size.columns * size.rows === 1)) {
    return { ok: false, reason: "unchanged" };
  }

  // Other span anchors are pinned. Authored cells can move forward only,
  // without passing a later authored cell or pinned span in reading order.
  const pinned = new Set<number>([anchor]), reserved = new Set(footprint);
  for (const span of before.spans) {
    if (span.at === anchor) continue;
    pinned.add(span.at);
    for (const at of gridFootprint(before.size, span)!) {
      if (reserved.has(at)) return { ok: false, reason: "blocked" };
      reserved.add(at);
    }
  }
  const original = grid.children!, moves: Move[] = [];
  let final = -1;
  for (const [from, cell] of original.entries()) {
    if (pinned.has(from)) {
      if (from <= final) return { ok: false, reason: "blocked" };
      final = from;
    } else if (!vacantGridCell(cell)) {
      let to = Math.max(from, final + 1);
      while (to < original.length && reserved.has(to)) to++;
      if (to >= original.length) return { ok: false, reason: "blocked" };
      if (to !== from) moves.push({ from, to });
      final = to;
    }
  }

  const children = original.slice();
  for (const { from } of moves) children[from] = { type: "group", props: { gridCell: "true" }, children: [] };
  for (const { from, to } of moves) children[to] = original[from];
  const props = { ...original[anchor].props };
  delete props.gridColumnSpan;
  delete props.gridRowSpan;
  if (size.columns > 1) props.gridColumnSpan = String(size.columns);
  if (size.rows > 1) props.gridRowSpan = String(size.rows);
  children[anchor] = { ...original[anchor], props };
  return { ok: true, node: { ...grid, children }, moves };
}

// Commit returns one immutable document and keeps the anchor selected. A
// changed snapshot is stale rather than silently replanning accepted moves.
export function applyGridSpanEdit(doc: Doc, path: string, snapshot: DNode, anchor: number, size: GridSize): GridSpanEdit {
  const where = parsePath(path);
  if (!where?.indexes.length || formatPath(where) !== path || getNode(doc, path) !== snapshot) {
    return { ok: false, reason: "stale" };
  }
  const plan = planGridSpanEdit(snapshot, anchor, size);
  if (!plan.ok) return plan;
  const next = updateNode(doc, path, () => plan.node);
  return { ok: true, doc: next, path: formatPath({ ...where, indexes: [...where.indexes, anchor] }), moves: plan.moves };
}
