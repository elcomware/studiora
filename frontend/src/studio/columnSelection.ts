import { maxColumns } from "./columnWidths";
import { formatPath, getNode, parentOf, parsePath, type Doc } from "./doc";

export type ColumnSide = "before" | "after";

// Find the actual selected column or its nearest enclosing column, without
// interpreting a malformed path as a different position or crossing a row.
export function columnSelectionAt(doc: Doc, path: string): string {
  const parsed = parsePath(path);
  if (!parsed || formatPath(parsed) !== path || !getNode(doc, path)) return "";
  for (let at = path; at.includes("/"); at = parentOf(at)) {
    const candidate = getNode(doc, at);
    if (candidate?.type === "columns") break;
    if (candidate?.type === "column" && getNode(doc, parentOf(at))?.type === "columns") return at;
  }
  return "";
}

export function adjacentColumnTarget(doc: Doc, path: string) {
  const column = columnSelectionAt(doc, path);
  if (!column) return null;
  const row = parentOf(column);
  const cells = getNode(doc, row)?.children;
  if (!cells?.length || cells.some((cell) => cell.type !== "column")) return null;
  const index = Number(column.slice(column.lastIndexOf("/") + 1));
  return { row, cells, index };
}

export function columnInsertionAvailability(doc: Doc, path: string) {
  const target = adjacentColumnTarget(doc, path);
  return !target ? "unavailable" : target.cells.length >= maxColumns ? "limit" : "available";
}
