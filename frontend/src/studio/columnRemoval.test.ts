import { expect, it } from "vitest";
import { getNode, makeRow, setProp, type Doc } from "./doc";
import { applyColumnRemoval, planColumnRemoval } from "./columnRemoval";

const path = "page:home/0";
const fixture = (count = "3") => ({ pages: [{ id: "home", nodes: [makeRow(count)] }] } as Doc);

it("merges in original order and preserves source and unaffected siblings", () => {
  const doc = fixture();
  const row = getNode(doc, path)!;
  const first = planColumnRemoval(doc, path + "/0")!;
  const second = planColumnRemoval(doc, path + "/1")!;
  for (const plan of [first, second]) {
    const next = applyColumnRemoval(doc, plan, { action: "merge" })!;
    const cells = getNode(next.doc, path)!.children!;
    expect(cells[0].children?.map(node => node.props?.text)).toEqual(["Cell 1", "Cell 2"]);
    expect(cells[1]).toBe(row.children![2]);
    expect(row.children).toHaveLength(3);
    expect(next.path).toBe(path);
  }
});

it("protects against stale rows, invalid destinations and deleting the final column", () => {
  const doc = fixture();
  const plan = planColumnRemoval(doc, path + "/1")!;
  expect(applyColumnRemoval(doc, plan, { action: "move", destination: 1 })).toBeNull();
  const edited = setProp(doc, path + "/2/0", "text", "New third cell");
  expect(applyColumnRemoval(edited, plan, { action: "delete" })).toBeNull();
  const singleton = fixture("1");
  expect(applyColumnRemoval(singleton, planColumnRemoval(singleton, path + "/0")!, { action: "delete" })).toBeNull();
  expect(planColumnRemoval(doc, path + "/0/0")).toBeUndefined();
});
