# DEV-ROW-15 grid ↔ data table conversion spike

Unapplied and unreleased. Guarded, small text-only slice: preserve dimensions, coordinates, anchor and plain/rich text; only a previously visual bold-600 first row can become explicit semantic header, and reversing a native header produces a visually bold grid row. Declines rich structure, non-header styles, caption, row-header semantics, typed properties, overflow and ragged tables rather than dropping content; no wider column types or phone-layout claim. Five isolated Vitest cases passed after red using actual existing makeGrid/types. Adjust imports when moved into Studio. UI entry points: existing Grid Controls and Table Layout. Use snapshot/cancel/preview and one Undo. Backend/native and browser acceptance not yet performed.

## gridTable.ts

```ts
import type { DNode } from "../repo/frontend/src/studio/doc";
import { gridSizeOf, makeGrid } from "../repo/frontend/src/studio/gridShape";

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
```

## gridTable.test.ts

```ts
import { expect, it } from "vitest";
import { convertGridData } from "./gridTable";
import { makeGrid } from "../repo/frontend/src/studio/gridShape";
import type { DNode } from "../repo/frontend/src/studio/doc";

const input = () => makeGrid({ columns: 2, rows: 2 })!;
const paragraph = (props: Record<string, string>): DNode => ({ type: "paragraph", props });

it("keeps row order, anchor and empty coordinates across a native header table and back", () => {
  const grid = input();
  grid.props!.anchor = "pricelist";
  grid.children![0].children = [paragraph({ text: "Name" })];
  grid.children![1].children = [paragraph({ text: "Fee", rich: "<em>Fee</em>" })];
  grid.children![2].children = [paragraph({ text: "Guide" })];
  const result = convertGridData(grid, "table", true);
  expect(result?.props).toEqual({ anchor: "pricelist", header: "true" });
  expect(result?.children?.map(r => r.children?.map(c => c.props?.text ?? ""))).toEqual([["Name", "Fee"], ["Guide", ""]]);
  expect(result?.children?.[0]?.children?.[1].props?.rich).toBe("<em>Fee</em>");
  const again = convertGridData(result!, "grid", false);
  expect(again?.props).toEqual({ ...input().props, anchor: "pricelist" });
  expect(again?.children?.map(c => c.children?.[0]?.props?.text ?? "")).toEqual(["Name","Fee","Guide",""]);
  expect(again?.children?.[0]?.children?.[0].props?.fontWeight).toBe("600");
  expect(convertGridData(again!, "table", true)).toEqual(result);
});
it("does not drop a deliberate bold header if No header was chosen", () => {
  const grid = input();
  grid.children![0].children = [paragraph({ text: "Name", fontWeight: "600" })];
  expect(convertGridData(grid, "table", false)).toBeNull();
  expect(convertGridData(grid, "table", true)?.props?.header).toBe("true");
});
it("refuses image content, multi-node cells and non-header author styles", () => {
  for (const children of [
    [{ type: "image", props: { src: "demo.svg" } }],
    [paragraph({ text: "First" }), paragraph({ text: "Second" })],
    [paragraph({ text: "Important", fontWeight: "800" })],
  ]) {
    const grid = input();
    grid.children![0].children = children;
    expect(convertGridData(grid, "table", true)).toBeNull();
  }
});
it("keeps styled cells, captions and table-only semantics out of lossy conversions", () => {
  const grid = input();
  grid.children![0].props!.background = "yellow";
  expect(convertGridData(grid, "table", false)).toBeNull();
  const table = convertGridData(input(), "table", true)!;
  for (const props of [{ caption: "Keep me" }, { rowHeaders: "true" }, { boxWidth: "1200px" }]) {
    expect(convertGridData({ ...table, props }, "grid", false)).toBeNull();
  }
});
it("refuses ragged native tables and does not truncate a tall table", () => {
  const table = convertGridData(input(), "table", false)!;
  table.children![0].children!.pop();
  expect(convertGridData(table, "grid", false)).toBeNull();
  table.children![0].children!.push({ type: "table-cell" });
  const tall = { ...table, children: Array.from({ length: 13 }, () => table.children![0]) };
  expect(convertGridData(tall, "grid", false)).toBeNull();
});
```
