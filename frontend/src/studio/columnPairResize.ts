import { maxColumns } from "./columnWidths";
import { formatPath, getNode, parsePath, sameNode, updateNode, type DNode, type Doc } from "./doc";

const ROW = 100_000; // thousandths of a percent
const MIN_TRACK = 48; // canvas CSS pixels
const SNAP_RADIUS = 6; // visible, host-space pixels

export type PairPlan = {
  path: string;
  original: DNode;
  boundary: number;
  prefix: number;
  first: number;
  total: number;
};
type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom">;
export type PairFrame = {
  span: number;
  boundary: number;
  top: number;
  bottom: number;
  direction: 1 | -1;
  scale: number;
  minimum: number;
  maximum: number;
};

export function percentageUnits(width: string): number {
  const match = /^(\d{1,3})(?:\.(\d{1,3}))?%$/.exec(width);
  if (!match) return NaN;
  return Number(match[1]) * 1000 + Number((match[2] ?? "").padEnd(3, "0"));
}

export function needsWidthReview(node: DNode): boolean {
  return Object.entries(node.props ?? {}).some(([key, value]) => !!value &&
    (/^(?:advancedCss|boxWidth|minWidth|maxWidth|position|hidden)(?:@|$)/.test(key) || key.startsWith("width@")));
}

// A normal two-cell row can express its implicit 50/50 with no siblings
// affected. More automatic cells, mixed units and author CSS are not
// silently converted just because the pointer crossed one boundary.
export function planColumnPair(doc: Doc, path: string, boundary: number): PairPlan | null {
  const p = parsePath(path);
  if (!p || p.scope !== "page" || formatPath(p) !== path || doc.site?.customCss?.trim()) return null;
  const original = getNode(doc, path);
  const cells = original?.children;
  if (original?.type !== "columns" || !cells || cells.length < 2 || cells.length > maxColumns ||
      !Number.isInteger(boundary) || boundary < 0 || boundary >= cells.length - 1 ||
      needsWidthReview(original) || cells.some(cell => cell.type !== "column" || needsWidthReview(cell))) return null;

  const widths = cells.map(cell => cell.props?.width ?? "");
  const values = widths.length === 2 && widths.every(width => width === "") ? [ROW / 2, ROW / 2] : widths.map(percentageUnits);
  if (values.some(width => !Number.isFinite(width) || width <= 0 || width > ROW) ||
      Math.abs(values.reduce((a, b) => a + b, 0) - ROW) > 10) return null;

  return {
    path, original, boundary, first: values[boundary],
    prefix: values.slice(0, boundary).reduce((a, b) => a + b, 0),
    total: values[boundary] + values[boundary + 1],
  };
}

// Use measured CSS pixels. The gap does not resize either neighbour. A
// stacked, hidden, overlapped or too-small pair has no useful handle.
export function measurePair(plan: PairPlan, a: Box, b: Box, direction: "ltr" | "rtl", scale: number): PairFrame | null {
  const top = Math.max(a.top, b.top);
  const bottom = Math.min(a.bottom, b.bottom);
  const span = a.right - a.left + b.right - b.left;
  const before = direction === "rtl" ? b.right : a.right;
  const after = direction === "rtl" ? a.left : b.left;
  if (![top, bottom, span, scale, before, after].every(Number.isFinite) ||
      bottom - top < 16 || a.right <= a.left || b.right <= b.left || span <= MIN_TRACK * 2 || scale <= 0 || before > after + 1) return null;
  const minimum = Math.max(1, Math.ceil(plan.total * MIN_TRACK / span));
  const maximum = plan.total - minimum;
  // Don't start a gesture from a value the first small motion would make jump.
  if (minimum >= maximum || plan.first < minimum || plan.first > maximum) return null;
  return { span, boundary: (before + after) / 2, top, bottom, scale, direction: direction === "rtl" ? -1 : 1, minimum, maximum };
}

const bound = (value: number, { minimum, maximum }: PairFrame) => Math.max(minimum, Math.min(maximum, Math.round(value)));

export function dragColumnPair(plan: PairPlan, frame: PairFrame, dx: number, unsnapped: boolean, guides?: readonly number[]): number {
  if (!Number.isFinite(dx) || dx === 0) return plan.first;
  const value = bound(plan.first + dx * frame.direction / frame.scale * plan.total / frame.span, frame);
  if (unsnapped) return value;
  if (guides?.length) {
    const target = frame.boundary + dx / frame.scale;
    let nearest = value, distance = SNAP_RADIUS;
    for (const line of guides) {
      const error = Math.abs(line - target) * frame.scale;
      if (!Number.isFinite(error) || error > distance) continue;
      const width = Math.round(plan.first + (line - frame.boundary) * frame.direction * plan.total / frame.span);
      if (width < frame.minimum || width > frame.maximum) continue;
      nearest = width;
      distance = error;
    }
    return nearest;
  }
  const candidates = [
    ...[1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4].map(ratio => Math.round(plan.total * ratio)),
    ...Array.from({ length: 11 }, (_, i) => Math.round(ROW * (i + 1) / 12) - plan.prefix),
  ];
  let distance = SNAP_RADIUS;
  let closest = value;
  for (const point of candidates) {
    if (point < frame.minimum || point > frame.maximum) continue;
    const pixels = Math.abs(point - value) / plan.total * frame.span * frame.scale;
    if (pixels <= distance) { closest = point; distance = pixels; }
  }
  return closest;
}

export function stepColumnPair(_: PairPlan, frame: PairFrame, value: number, key: string, coarse = false): number {
  if (key === "Home") return frame.minimum;
  if (key === "End") return frame.maximum;
  if (key !== "ArrowLeft" && key !== "ArrowRight") return value;
  const side = key === "ArrowRight" ? 1 : -1;
  return bound(value + side * frame.direction * (coarse ? 5_000 : 1_000), frame);
}

export function commitColumnPair(doc: Doc, plan: PairPlan, first: number): Doc | null {
  if (!Number.isInteger(first) || first < 1 || first >= plan.total || first === plan.first ||
      !sameNode(getNode(doc, plan.path), plan.original)) return null;
  // Revalidate the full target before changing the current editor document.
  const current = planColumnPair(doc, plan.path, plan.boundary);
  if (!current || current.total !== plan.total || current.first !== plan.first) return null;
  return updateNode(doc, plan.path, row => ({
    ...row,
    children: row.children!.map((cell, index) => {
      const width = index === plan.boundary ? first : index === plan.boundary + 1 ? plan.total - first : undefined;
      return width === undefined ? cell : { ...cell, props: { ...cell.props, width: `${width / 1000}%` } };
    }),
  }));
}
