import { maxColumns } from "./columnWidths";
import { formatPath, getNode, parentOf, parsePath, rowOf, sameNode, updateNode, type DNode, type Doc } from "./doc";

export type RowSide = "above" | "below";
type RowPlacement = "stack" | "wrap";
type RowWidth = "wide" | "full";
type RejectedRow = "unavailable" | "restricted" | "width-sensitive";
export type RowPlan = RowPlacement | RejectedRow;
export type RowReceipt = { doc: Doc; path: string; original: string };

const managedStack = (node: DNode) => Boolean(
  node.props?.gridCell === "true" || node.props?.sectionSlot || node.props?.sectionCategory ||
  node.props?.imageTextLayout || node.props?.layout === "grid",
);

// Responsive/custom sizing or positioning may depend on the current
// containing block. Do not silently change that ownership.
const customWidthOwnership = (row: DNode) => Object.entries(row.props ?? {}).some(([key, value]) =>
  !!value && (/^(?:boxWidth|minWidth|maxWidth|advancedCss|position)(?:@|$)/.test(key) || key.startsWith("containerWidth@")),
);

function resolveRow(doc: Doc, selection: string): {
  path: string; row: DNode; parentPath: string; mode: RowPlacement; carryWidth?: RowWidth;
} | RejectedRow {
  const parsed = parsePath(selection);
  if (!parsed || formatPath(parsed) !== selection || !getNode(doc, selection)) return "unavailable";
  const path = rowOf(doc, selection);
  const row = getNode(doc, path);
  if (!row?.children?.length || row.children.length > maxColumns || row.children.some(cell => cell.type !== "column"))
    return "unavailable";
  if (parsed.scope !== "page") return "restricted";
  const parentPath = parentOf(path);
  const parent = getNode(doc, parentPath);
  // A dedicated layout may depend on its exact children. In the first
  // slice only ordinary page, vertical Group and Column scopes change.
  for (let at = parentPath; at.includes("/"); at = parentOf(at)) {
    const ancestor = getNode(doc, at);
    if (!ancestor || !["group", "column", "columns"].includes(ancestor.type) || managedStack(ancestor)) return "restricted";
  }
  if (parent?.type === "group" && parent.props?.layout === "stack") return { path, row, parentPath, mode: "stack" };
  if (parent && (parent.type !== "column" &&
      !(parent.type === "group" && (!parent.props?.layout || parent.props.layout === "constrained")))) return "restricted";
  if (customWidthOwnership(row)) return "width-sensitive";
  const width = row.props?.containerWidth;
  const carryWidth = width === "wide" || width === "full" ? width : undefined;
  // At page root, both HTML and WordPress use the direct child's width to
  // free the parent layout. Let the new wrapper carry the same preset
  // without removing it from the original row. Custom/nested cases have
  // not established the equivalent container geometry.
  if (carryWidth && (parent || doc.site?.customCss?.trim())) return "width-sensitive";
  return { path, row, parentPath, mode: "wrap", carryWidth };
}

export function adjacentRowPlan(doc: Doc, selection: string): RowPlan {
  const resolved = resolveRow(doc, selection);
  return typeof resolved === "string" ? resolved : resolved.mode;
}

function newRowMatching(row: DNode): DNode {
  const widths = row.children!.map(cell => cell.props?.width ?? "");
  const percentages = widths.every(width => /^(?:100|[1-9]?[0-9])(?:\.\d{1,3})?%$/.test(width) && parseFloat(width) > 0);
  const total = widths.reduce((value, width) => value + parseFloat(width), 0);
  const copyShares = percentages && Math.abs(total - 100) <= 0.010001;
  return {
    type: "columns",
    children: widths.map(width => ({ type: "column", ...(copyShares ? { props: { width } } : {}), children: [] })),
  };
}

export function insertAdjacentRow(doc: Doc, selection: string, side: RowSide): RowReceipt | null {
  const target = resolveRow(doc, selection);
  if (typeof target === "string") return null;
  const { mode, path, row, parentPath, carryWidth } = target;
  const added = newRowMatching(row);
  const below = side === "below";
  if (mode === "stack") {
    const original = Number(path.slice(path.lastIndexOf("/") + 1));
    const at = original + (below ? 1 : 0);
    const next = updateNode(doc, parentPath, parent => ({
      ...parent,
      children: [...parent.children!.slice(0, at), added, ...parent.children!.slice(at)],
    }));
    return { doc: next, path: `${parentPath}/${at}`, original: `${parentPath}/${original + (below ? 0 : 1)}` };
  }
  const next = updateNode(doc, path, current => ({
    type: "group", props: { layout: "stack", ...(carryWidth ? { containerWidth: carryWidth } : {}) },
    children: below ? [current, added] : [added, current],
  }));
  return { doc: next, path: `${path}/${below ? 1 : 0}`, original: `${path}/${below ? 0 : 1}` };
}

// A lazy command must not reuse its old index after a different row moved
// there, or undo another edit that arrived while the module was loading.
export function prepareAdjacentRow(original: Doc, latest: Doc | null, selection: string, side: RowSide) {
  const target = resolveRow(original, selection);
  if (typeof target === "string") return target;
  if (!latest || !sameNode(getNode(latest, target.path), target.row) ||
      !sameNode(getNode(latest, target.parentPath), getNode(original, target.parentPath))) return "stale";
  return insertAdjacentRow(latest, selection, side) ?? "restricted";
}
