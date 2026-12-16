import { expect, test } from "vitest";
import { convertGrid, planGridResize } from "./gridModel";
import { makeGrid } from "./gridShape";
import type { DNode } from "./doc";

const paragraph = (value: string): DNode => ({ type: "paragraph", props: { text: value } });

test("grid grows without changing original coordinates or content", () => {
  const grid = makeGrid({ columns: 2, rows: 2 })!;
  const cells = grid.children!;
  cells[2].children = [paragraph("Row two, cell one")];
  const change = planGridResize(grid, { columns: 3, rows: 3 })!;
  expect(change.needsMerge).toBe(false);
  expect(change.node.children).toHaveLength(9);
  expect(change.node.children![3]).toBe(cells[2]);
  expect(cells).toHaveLength(4);
});

test("shrinking explicitly preserves populated and styled overflow cells", () => {
  const grid = makeGrid({ columns: 2, rows: 2 })!;
  const cells = grid.children!;
  cells[1].children = [paragraph("first overflow")];
  cells[3].props = { gridCell: "true", anchor: "keep-me" };
  const result = planGridResize(grid, { columns: 1, rows: 1 })!;
  expect(result.needsMerge).toBe(true);
  expect(result.node.children![0].children).toEqual([
    { type: "group", props: {}, children: [paragraph("first overflow")] },
    { type: "group", props: { anchor: "keep-me" }, children: [] },
  ]);
  expect(cells[3].props?.gridCell).toBe("true");
  expect(planGridResize(grid, { columns: 13, rows: 1 })).toBeNull();
});

test("converting preserves content in authored order and does not relabel the group", () => {
  const stack: DNode = { type: "group", props: { layout: "stack", tag: "section", anchor: "region", gap: "2rem" },
    children: [paragraph("one"), paragraph("two"), paragraph("three")] };
  const grid = convertGrid(stack, "grid")!;
  expect(grid.props).toEqual({ ...stack.props, layout: "grid", gridColumns: "2", gridRows: "2" });
  expect(grid.children?.slice(0, 3).map(cell => cell.children![0])).toEqual(stack.children!);
  const row = convertGrid(grid, "row")!;
  expect(row.props).toEqual({ ...stack.props, layout: "row" });
  expect(row.children?.slice(0, 3).map(cell => cell.children![0])).toEqual(stack.children!);
  expect(row.children?.every(cell => cell.props?.gridCell == null)).toBe(true);
});
