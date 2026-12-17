# DEV-ROW-20 typed node builder spike (unapplied)

Uses exact existing DNode/makeGrid. Adjust import paths to ./doc and ./gridShape when moving into Studio. Seven parser + builder unit cases passed combined. No UI / editor acceptance yet.

## spreadsheetNodes.ts

```ts
import type { DNode } from "../repo/frontend/src/studio/doc";
import { makeGrid } from "../repo/frontend/src/studio/gridShape";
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
```

## spreadsheetNodes.test.ts

```ts
import { expect, it } from "vitest";
import { parseSpreadsheetCells } from "./spreadsheetCells";
import { spreadsheetNode } from "./spreadsheetNodes";

it("builds editable native table cells and keeps heading intent separate from plain text", () => {
  const cells = parseSpreadsheetCells("Week\tBudget\nA\t=SUM(B3:B4)");
  const node = spreadsheetNode(cells, "table", true);
  expect(node).toEqual({ type: "table", props: { header: "true" }, children: [
    { type: "table-row", children: [
      { type: "table-cell", props: { text: "Week" } }, { type: "table-cell", props: { text: "Budget" } },
    ] },
    { type: "table-row", children: [
      { type: "table-cell", props: { text: "A" } }, { type: "table-cell", props: { text: "=SUM(B3:B4)" } },
    ] },
  ]});
  expect(spreadsheetNode(cells, "table", false)?.props?.header).toBeUndefined();
});

it("uses normal grid groups and a visual heading row without turning written text into HTML", () => {
  const cells = parseSpreadsheetCells("<b>Week</b>\tBudget\nA\t");
  const node = spreadsheetNode(cells, "grid", true);
  expect(node?.props).toEqual({ layout: "grid", gridColumns: "2", gridRows: "2" });
  expect(node?.children?.map(n => n.children?.[0]?.props)).toEqual([
    { text: "<b>Week</b>", fontWeight: "600" }, { text: "Budget", fontWeight: "600" }, { text: "A" }, undefined,
  ]);
});

it("does not truncate input to make it fit a grid", () => {
  const cells = parseSpreadsheetCells(Array.from({ length: 13 }, () => "A").join("\n"));
  expect(spreadsheetNode(cells, "grid", false)).toBeNull();
  expect(spreadsheetNode(cells, "table", false)?.children).toHaveLength(13);
  expect(spreadsheetNode({ ok: false, reason: "malformed" }, "table", true)).toBeNull();
});
```
