import type { DNode } from "./doc";
import { gridSizeOf, makeGrid } from "./gridShape";

function only(node: DNode, keys: readonly string[]): boolean {
  return Object.keys(node.props ?? {}).every(key => keys.includes(key));
}

function textProps(node?: DNode): Record<string, string> {
  const props: Record<string, string> = {};
  for (const key of ["text", "rich"]) {
    const value = node?.props?.[key];
    if (value !== undefined) props[key] = value;
  }
  return props;
}

export function convertGridData(node: DNode, into: "table" | "grid", header: boolean): DNode | null {
  const retained = node.props?.anchor === undefined ? {} : { anchor: node.props.anchor };
  if (into === "table") {
    const size = gridSizeOf(node), cells = node.children ?? [];
    if (!size || cells.length !== size.columns * size.rows || !only(node, ["layout", "gridRows", "gridColumns", "anchor"])) return null;
    const rows: DNode[] = [];
    for (let r = 0; r < size.rows; r++) {
      const children: DNode[] = [];
      for (const cell of cells.slice(r * size.columns, (r + 1) * size.columns)) {
        if (cell.type !== "group" || cell.props?.gridCell !== "true" || !only(cell, ["gridCell"]) || (cell.children?.length ?? 0) > 1) return null;
        const copy = cell.children?.[0];
        if (copy && (copy.type !== "paragraph" || copy.children?.length ||
          !only(copy, ["text", "rich", "fontWeight"]) ||
          (copy.props?.fontWeight !== undefined && !(header && r === 0 && copy.props.fontWeight === "600")))) return null;
        children.push({ type: "table-cell", props: textProps(copy) });
      }
      rows.push({ type: "table-row", children });
    }
    return { type: "table", props: { ...retained, ...(header ? { header: "true" } : {}) }, children: rows };
  }
  const rows = node.children ?? [];
  if (node.type !== "table" || !only(node, ["anchor", "header"]) || !["", "true"].includes(node.props?.header ?? "")) return null;
  const columns = rows[0]?.children?.length ?? 0;
  const grid = makeGrid({ columns, rows: rows.length });
  if (!grid?.children) return null;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r], children = row.children ?? [];
    if (row.type !== "table-row" || !only(row, []) || children.length !== columns) return null;
    for (let c = 0; c < children.length; c++) {
      const cell = children[c];
      if (cell.type !== "table-cell" || cell.children?.length || !only(cell, ["text", "rich"])) return null;
      const props = textProps(cell);
      if (Object.keys(props).length && (props.text || props.rich)) {
        if (node.props?.header === "true" && r === 0) props.fontWeight = "600";
        grid.children[r * columns + c].children = [{ type: "paragraph", props }];
      }
    }
  }
  return { ...grid, props: { ...grid.props, ...retained } };
}
