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

export function distributeColumnWidths(doc: Doc, plan: DistributionPlan, selected: readonly number[]): Doc | null {
  const current = planColumnDistribution(doc, plan.path);
  if (!current || !sameNode(current.original, plan.original)) return null;
  const result = distributedWidths(current, selected);
  if (!result) return null;
  return updateNode(doc, current.path, row => ({
    ...row,
    children: row.children!.map((cell, i) => current.widths[i] === result[i] ? cell :
      { ...cell, props: { ...cell.props, width: `${result[i] / 1000}%` } }),
  }));
}
