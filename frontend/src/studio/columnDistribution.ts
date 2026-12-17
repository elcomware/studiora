import { maxColumns } from "./columnWidths";
import { needsWidthReview, percentageUnits } from "./columnPairResize";
import { formatPath, getNode, parsePath, sameNode, updateNode, type DNode, type Doc } from "./doc";

export type DistributionPlan = { path: string; original: DNode; widths: number[] };

export function planColumnDistribution(doc: Doc, path: string): DistributionPlan | null {
  const parsed = parsePath(path);
  if (!parsed || parsed.scope !== "page" || formatPath(parsed) !== path || doc.site?.customCss?.trim()) return null;
  const row = getNode(doc, path), columns = row?.children;
  if (row?.type !== "columns" || !columns || columns.length < 2 || columns.length > maxColumns ||
      needsWidthReview(row) || columns.some(column => column.type !== "column" || needsWidthReview(column))) return null;
  const widths = columns.map(column => percentageUnits(column.props?.width ?? ""));
  if (widths.some(width => !Number.isFinite(width) || width <= 0 || width > 100_000) ||
      Math.abs(widths.reduce((sum, width) => sum + width, 0) - 100_000) > 10) return null;
  return { path, original: row, widths };
}

export function distributedWidths(plan: DistributionPlan, selected: readonly number[]): number[] | null {
  if (selected.length < 2 || new Set(selected).size !== selected.length ||
      selected.some(i => !Number.isInteger(i) || i < 0 || i >= plan.widths.length)) return null;
  const sorted = [...selected].sort((a, b) => a - b);
  const sum = sorted.reduce((total, i) => total + plan.widths[i], 0);
  const width = Math.floor(sum / sorted.length), remainder = sum % sorted.length;
  const next = [...plan.widths];
  sorted.forEach((i, j) => { next[i] = width + (j < remainder ? 1 : 0); });
  return next.some((value, i) => value !== plan.widths[i]) ? next : null;
}

export function copiedColumnWidths(plan: DistributionPlan, source: number, targets: readonly number[], balance: boolean):
  { kind: "ready"; widths: number[] } | { kind: "select" | "same" | "balance" | "overflow" } {
  const valid = (i: number) => Number.isInteger(i) && i >= 0 && i < plan.widths.length;
  const picked = new Set(targets);
  if (!valid(source) || !picked.size || picked.size !== targets.length ||
      picked.has(source) || targets.some(i => !valid(i))) return { kind: "select" };
  const value = plan.widths[source], next = [...plan.widths];
  let delta = 0;
  for (const i of picked) {
    delta += value - plan.widths[i];
    next[i] = value;
  }
  if (!next.some((width, i) => width !== plan.widths[i])) return { kind: "same" };
  if (delta === 0) return { kind: "ready", widths: next };
  const remaining = next.map((_, i) => i).filter(i => i !== source && !picked.has(i));
  const total = remaining.reduce((sum, i) => sum + next[i], 0);
  const available = total - delta;
  if (!remaining.length || available < remaining.length) return { kind: "overflow" };
  if (!balance) return { kind: "balance" };
  let applied = 0;
  const fraction = remaining.map(i => {
    const numerator = available * next[i];
    next[i] = Math.floor(numerator / total);
    applied += next[i];
    return { i, remainder: numerator % total };
  }).sort((a, b) => b.remainder - a.remainder || a.i - b.i);
  for (let j = 0; j < available - applied; j++) next[fraction[j].i] += 1;
  if (next.some(width => width < 1)) return { kind: "overflow" };
  return { kind: "ready", widths: next };
}

export function commitColumnWidths(doc: Doc, current: DistributionPlan, result: readonly number[]): Doc {
  return updateNode(doc, current.path, row => ({
    ...row,
    children: row.children!.map((cell, i) => current.widths[i] === result[i] ? cell :
      { ...cell, props: { ...cell.props, width: `${result[i] / 1000}%` } }),
  }));
}

export function distributeColumnWidths(doc: Doc, plan: DistributionPlan, selected: readonly number[]): Doc | null {
  const current = planColumnDistribution(doc, plan.path);
  if (!current || !sameNode(current.original, plan.original)) return null;
  const result = distributedWidths(current, selected);
  return result ? commitColumnWidths(doc, current, result) : null;
}
