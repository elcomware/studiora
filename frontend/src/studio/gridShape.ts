import type { DNode } from "./doc";

export const GRID_LIMIT = 12;
export type GridSize = { columns: number; rows: number };

export function gridDimension(raw: string): number | null {
  return /^(?:[1-9]|1[0-2])$/.test(raw) ? Number(raw) : null;
}

export function makeGrid(size: GridSize): DNode | null {
  const columns = gridDimension(String(size.columns)), rows = gridDimension(String(size.rows));
  if (columns == null || rows == null) return null;
  return {
    type: "group", props: { layout: "grid", gridColumns: String(columns), gridRows: String(rows) },
    children: Array.from({ length: columns * rows }, () => ({ type: "group", props: { gridCell: "true" }, children: [] })),
  };
}

export function gridSizeOf(node: DNode | undefined): GridSize | null {
  if (node?.type !== "group" || node.props?.layout !== "grid") return null;
  const columns = gridDimension(node.props.gridColumns ?? ""), rows = gridDimension(node.props.gridRows ?? "");
  return columns == null || rows == null ? null : { columns, rows };
}
