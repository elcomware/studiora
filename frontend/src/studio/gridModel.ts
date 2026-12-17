import type { DNode } from "./doc";
import { hasGridPlacement } from "./gridPlacement";
import { GRID_LIMIT, gridSizeOf, makeGrid, type GridSize } from "./gridShape";

function unmark(cell: DNode): DNode {
  const props = { ...cell.props };
  delete props.gridCell;
  return { ...cell, props };
}

export function planGridResize(grid: DNode, size: GridSize): { node: DNode; needsMerge: boolean } | null {
  if (hasGridPlacement(grid)) return null;
  const before = gridSizeOf(grid);
  const next = makeGrid(size);
  if (!before || !next?.children) return null;
  if (size.columns === before.columns && size.rows === before.rows) return null;
  const cells = next.children;
  const overflow: { into: number; cell: DNode }[] = [];
  grid.children?.forEach((cell, i) => {
    const column = i % before.columns, row = Math.floor(i / before.columns);
    if (column < size.columns && row < size.rows) cells[row * size.columns + column] = cell;
    else if (cell.children?.length || Object.keys(cell.props ?? {}).some(key => key !== "gridCell" && !!cell.props?.[key])) {
      const into = Math.min(row, size.rows - 1) * size.columns + Math.min(column, size.columns - 1);
      overflow.push({ into, cell });
    }
  });
  for (const { into, cell } of overflow) {
    const dest = cells[into];
    cells[into] = { ...dest, children: [...(dest.children ?? []), unmark(cell)] };
  }
  return { node: { ...grid, props: { ...grid.props, ...next.props }, children: cells }, needsMerge: overflow.length > 0 };
}

export function convertGrid(node: DNode, into: "grid" | "row" | "stack" | "wrap"): DNode | null {
  if (hasGridPlacement(node) || node.type !== "group" || node.props?.layout === into || node.props?.sectionCategory || node.props?.imageTextLayout) return null;
  const props = { ...node.props };
  delete props.gridRows;
  delete props.gridColumns;
  delete props.gridFollowParentColumns;
  if (into !== "grid") return { ...node, props: { ...props, layout: into }, children: (node.children ?? []).map(unmark) };
  const existing = node.children ?? [];
  if (existing.length > GRID_LIMIT ** 2) return null;
  const columns = Math.min(GRID_LIMIT, Math.max(2, Math.ceil(Math.sqrt(existing.length))));
  const rows = Math.max(1, Math.ceil(existing.length / columns));
  const grid = makeGrid({ columns, rows })!;
  existing.forEach((child, i) => { grid.children![i].children = [child]; });
  return { ...node, props: { ...props, ...grid.props }, children: grid.children };
}
