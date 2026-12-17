import { maxColumns } from "./columnWidths";
import type { DNode } from "./doc";

type WidthTransfer = { survivors: number[]; donorIndex: number; donor: number; moved: number };
const full = 100_000;

function shares(cells: DNode[]): number[] {
  return cells.map(cell => {
    const m = /^(\d{1,3})(?:\.(\d{1,3}))?%$/.exec(cell.props?.width ?? "");
    return m ? Number(m[1]) * 1000 + Number((m[2] ?? "").padEnd(3, "0")) : 0;
  });
}

function totals(values: number[]) {
  return values.reduce((a, b) => a + b, 0);
}

function guarded(node: DNode): boolean {
  return Object.entries(node.props ?? {}).some(([k, v]) => !!v &&
    (/^(?:advancedCss|boxWidth|minWidth|maxWidth|position|hidden)(?:@|$)/.test(k) || k.startsWith("width@")));
}

// undefined: normal automatic reflow; null: no safe transfer. Callers share
// this plan between drop eligibility, the keyboard destination list and commit.
export function columnTransfer(source: DNode | undefined, target: DNode | undefined,
  fromIndex: number, donorIndex: number, ordinaryPage: boolean): WidthTransfer | undefined | null {
  const a = source?.children, b = target?.children;
  if (!ordinaryPage || source?.type !== "columns" || target?.type !== "columns" ||
      !a || a.length < 2 || a.length > maxColumns || !b || b.length < 1 || b.length >= maxColumns ||
      !a[fromIndex] || guarded(source) || guarded(target) ||
      [...a, ...b].some(cell => cell.type !== "column" || cell.props?.gridCell === "true" || guarded(cell))) return null;
  if ([...a, ...b].every(cell => !cell.props?.width)) return undefined;
  if (!b[donorIndex]) return null; // weighted moves must identify a donor explicitly
  const from = shares(a), into = shares(b), total = totals(from);
  if ([...from, ...into].some(x => x <= 0 || x > full) ||
      Math.abs(total - full) > 10 || Math.abs(totals(into) - full) > 10) return null;
  const moved = Math.floor(into[donorIndex] / 2);
  if (!moved) return null;
  const remaining = from.filter((_, i) => i !== fromIndex), sum = totals(remaining);
  const survivors = remaining.map(width => Math.floor(width * total / sum));
  let remainder = total - totals(survivors);
  // Keep the exact authored total. Stable largest remainder makes rounding
  // deterministic and leaves reordering with the existing, unmodified widths.
  const order = remaining.map((width, i) => ({ i, remainder: width * total % sum }))
    .sort((x, y) => y.remainder - x.remainder || x.i - y.i);
  for (const entry of order) {
    if (!remainder) break;
    survivors[entry.i]++;
    remainder--;
  }
  return { survivors, donorIndex, donor: into[donorIndex] - moved, moved };
}

export function applyColumnTransfer(fit: WidthTransfer, survivors: DNode[], target: DNode[], moving: DNode) {
  const resize = (cell: DNode, width: number) => {
    cell.props = { ...cell.props, width: `${width / 1000}%` };
  };
  survivors.forEach((cell, i) => resize(cell, fit.survivors[i]));
  resize(target[fit.donorIndex], fit.donor);
  resize(moving, fit.moved);
}
