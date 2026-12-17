import type { DNode } from "./doc";
import { makeGrid } from "./gridShape";
import type { SpreadsheetCells } from "./spreadsheetCells";

export function spreadsheetNode(cells: SpreadsheetCells, target: "table" | "grid", header: boolean): DNode | null {
  if (!cells.ok) return null;
  if (target === "table") return {
    type: "table",
    ...(header ? { props: { header: "true" } } : {}),
    children: cells.rows.map(row => ({
      type: "table-row",
      children: row.map(text => ({ type: "table-cell", props: { text } })),
    })),
  };
  const grid = makeGrid({ columns: cells.columns, rows: cells.rows.length });
  if (!grid?.children) return null;
  const flat = cells.rows.flat();
  return {
    ...grid,
    children: grid.children.map((cell, i) => {
      const text = flat[i];
      if (!text) return cell;
      const props = { text, ...(header && i < cells.columns ? { fontWeight: "600" } : {}) };
      return { ...cell, children: [{ type: "paragraph", props }] };
    }),
  };
}
