import { expect, test } from "vitest";
import { getNode, insert, moveTo, setProp, updateNode, type DNode, type Doc } from "./doc";
import { convertGrid, planGridResize } from "./gridModel";
import { applyGridSpanEdit } from "./gridSpanEdit";
import { makeGrid } from "./gridShape";

const gridPath = "page:home/0";
const text = (value: string): DNode => ({ type: "paragraph", props: { text: value } });
function fixture(columns = 3, rows = 3) {
  const grid = makeGrid({ columns, rows })!;
  const cells = grid.children!;
  const unrelated = text("untouched");
  const doc = { schema: 1, pages: [{ id: "home", nodes: [grid, unrelated] }] } as Doc;
  return { doc, grid, cells, unrelated };
}

test("an atomic span moves authored cells forward without changing references or reading order", () => {
  const { doc, grid, cells, unrelated } = fixture();
  cells[0].children = [text("anchor")];
  cells[1].children = [text("first")];
  cells[2].props = { gridCell: "true", anchor: "real-target" };
  cells[3].props = { gridCell: "true", background: "#abc" };
  const result = applyGridSpanEdit(doc, gridPath, grid, 0, { columns: 2, rows: 2 });
  if (!result.ok) throw new Error(`Expected atomic movement; got ${result.reason}`);
  expect(result.moves).toEqual([{ from: 1, to: 2 }, { from: 2, to: 5 }, { from: 3, to: 6 }]);
  expect(result.path).toBe("page:home/0/0");
  expect(getNode(result.doc, result.path)?.props).toEqual({gridCell: "true", gridColumnSpan: "2", gridRowSpan: "2" });
  expect(getNode(result.doc, result.path)?.children).toBe(cells[0].children);
  expect(getNode(result.doc, gridPath)?.children?.[2]).toBe(cells[1]);
  expect(getNode(result.doc, gridPath)?.children?.[5]).toBe(cells[2]);
  expect(getNode(result.doc, gridPath)?.children?.[6]).toBe(cells[3]);
  expect(getNode(result.doc, "page:home/1")).toBe(unrelated);
  expect(getNode(doc, "page:home/0/2")).toBe(cells[2]);
});

test("shrinking releases covered coordinates without moving existing content or changing the original", () => {
  const { doc, grid, cells } = fixture();
  cells[0].props = { gridCell: "true", gridColumnSpan: "2", gridRowSpan: "2" };
  cells[5].children = [text("kept")];
  const result = applyGridSpanEdit(doc, gridPath, grid, 0, { columns: 1, rows: 1 });
  if (!result.ok) throw new Error(`Expected shrink; got ${result.reason}`);
  expect(result.moves).toEqual([]);
  expect(getNode(result.doc, result.path)?.props).toEqual({gridCell: "true"});
  expect(getNode(result.doc, "page:home/0/5")).toBe(cells[5]);
  expect(cells[0].props?.gridColumnSpan).toBe("2");
  expect(insert(result.doc, "page:home/0/4", text("available"))?.path).toBe("page:home/0/4/0");
});

test("refuses overlap, covered anchor, impossible fit and corrupted authored contents without modifying them", () => {
  const { doc, grid, cells } = fixture();
  cells[1].props = { gridCell: "true", gridColumnSpan: "2" };
  expect(applyGridSpanEdit(doc, gridPath, grid, 0, { columns: 2, rows: 1 })).toEqual({ ok: false, reason: "blocked" });
  expect(applyGridSpanEdit(doc, gridPath, grid, 2, { columns: 1, rows: 2 })).toEqual({ ok: false, reason: "blocked" });
  cells[2].props = { gridCell: "true", anchor: "can't disappear" };
  expect(applyGridSpanEdit(doc, gridPath, grid, 0, { columns: 1, rows: 2 })).toEqual({ ok: false, reason: "invalid" });
  const full = fixture(2, 2);
  full.cells.forEach((cell, i) => { cell.children = [text(String(i))]; });
  expect(applyGridSpanEdit(full.doc, gridPath, full.grid, 0, { columns: 2, rows: 2 })).toEqual({ ok: false, reason: "blocked" });
  expect(full.cells.map(c => c.children?.[0].props?.text)).toEqual(["0", "1", "2", "3"]);
});

test("rejects malformed paths and changed grid identity but preserves disjoint edits", () => {
  const { doc, grid } = fixture();
  const edit = { columns: 2, rows: 1 };
  expect(applyGridSpanEdit(doc, "page:home/00", grid, 0, edit)).toEqual({ok: false, reason: "stale"});
  const changed = updateNode(doc, "page:home/0/1", c => ({...c, children: [text("another edit")]}));
  expect(applyGridSpanEdit(changed, gridPath, grid, 0, edit)).toEqual({ok: false, reason: "stale"});
  const disjoint = updateNode(doc, "page:home/1", () => text("new sibling"));
  const result = applyGridSpanEdit(disjoint, gridPath, grid, 0, edit);
  if (!result.ok) throw new Error(`Expected a safe disjoint edit; got ${result.reason}`);
  expect(getNode(result.doc, "page:home/1")?.props?.text).toBe("new sibling");
  expect(applyGridSpanEdit(doc, gridPath, grid, 0, { columns: 1, rows: 1 })).toEqual({ok: false, reason: "unchanged"});
});

test("generic grid operations cannot overwrite explicit geometry or drop content into covered coordinates", () => {
  const { doc, grid, cells } = fixture();
  cells[0].props = { gridCell: "true", gridColumnSpan: "2", gridRowSpan: "2" };
  expect(planGridResize(grid, {columns: 4, rows: 3})).toBeNull();
  expect(convertGrid(grid, "stack")).toBeNull();
  expect(insert(doc, "page:home/0/4", text("hidden"))).toBeNull();
  expect(setProp(doc, "page:home/0/4", "anchor", "unreachable")).toBe(doc);
  expect(setProp(doc, "page:home/0/0", "gridColumnSpan", "3")).toBe(doc);
  expect(setProp(doc, "page:home/0", "galleryLayout", "masonry")).toBe(doc);
  expect(moveTo(doc, "page:home/1", "page:home/0/4", "inside")).toBeNull();
  expect(moveTo(doc, "page:home/0/5", "page:home/0/2", "before")).toBeNull();
  expect(insert(doc, "page:home/0/5", text("visible"))?.path).toBe("page:home/0/5/0");
});

test("allows imported explicit one-by-one geometry to be cleared and unlocked", () => {
  const { doc, grid, cells } = fixture();
  cells[0].props = { gridCell: "true", gridColumnSpan: "1", gridRowSpan: "1" };
  expect(planGridResize(grid, { columns: 4, rows: 3 })).toBeNull();
  const result = applyGridSpanEdit(doc, gridPath, grid, 0, { columns: 1, rows: 1 });
  if (!result.ok) throw new Error(`Expected explicit geometry to clear; got ${result.reason}`);
  const cleared = getNode(result.doc, gridPath)!;
  expect(cleared.children?.[0].props).toEqual({gridCell: "true"});
  expect(planGridResize(cleared, { columns: 4, rows: 3 })?.node.children).toHaveLength(12);
});
