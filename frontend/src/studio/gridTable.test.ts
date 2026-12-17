import { expect, it } from "vitest";
import { convertGridData } from "./gridTable";
import { makeGrid } from "./gridShape";
import type { DNode } from "./doc";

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
