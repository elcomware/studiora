import type { DNode } from "./doc";
import { gridDimension, gridSizeOf, type GridSize } from "./gridShape";

type Span = GridSize & { at: number };
type Placement = { size: GridSize; spans: Span[]; covered: Set<number> };

function explicitSpan(cell: DNode): boolean {
  return !!(cell.props?.gridColumnSpan || cell.props?.gridRowSpan);
}

export function hasGridPlacement(grid: DNode | undefined): boolean {
  return !!gridSizeOf(grid) && !!grid?.children?.some(explicitSpan);
}

// Match the persisted validator: an anchor, style or even a label makes
// an empty-looking cell authored. Only the default placeholder is vacant.
export function vacantGridCell(cell: DNode): boolean {
  return cell.type === "group" && cell.props?.gridCell === "true" &&
    Object.keys(cell.props).filter(key => cell.props?.[key] !== undefined).length === 1 && !cell.children?.length;
}

export function gridFootprint(grid: GridSize, { at, columns, rows }: Span): number[] | null {
  const row = Math.floor(at / grid.columns), col = at % grid.columns;
  if (![at, columns, rows].every(Number.isInteger) || at < 0 || at >= grid.columns * grid.rows ||
      columns < 1 || rows < 1 || columns > grid.columns - col || rows > grid.rows - row) return null;
  return Array.from({ length: columns * rows }, (_, i) => at + Math.floor(i / columns) * grid.columns + i % columns);
}

export function readGridPlacement(grid: DNode): Placement | null {
  const size = gridSizeOf(grid), cells = grid.children;
  if (!size || !cells || cells.length !== size.columns * size.rows) return null;
  const covered = new Set<number>(), spans: Span[] = [];
  for (const [at, cell] of cells.entries()) {
    if (cell.type !== "group" || cell.props?.gridCell !== "true") return null;
    const columns = gridDimension(cell.props.gridColumnSpan || "1"), rows = gridDimension(cell.props.gridRowSpan || "1");
    if (!columns || !rows) return null;
    const span = { at, columns, rows };
    if (!explicitSpan(cell)) continue;
    const footprint = gridFootprint(size, span);
    if (!footprint) return null;
    for (const next of footprint.slice(1)) {
      if (covered.has(next) || !vacantGridCell(cells[next])) return null;
      covered.add(next);
    }
    spans.push(span);
  }
  return { size, covered, spans };
}
