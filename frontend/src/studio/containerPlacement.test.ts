import starter from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { containerPlacement } from "./containerPlacement";
import { insertContainer } from "./containerInsertion";
import { getNode, type Doc } from "./doc";

const doc: Doc = {
  ...JSON.parse(starter) as Doc,
  pages: [{ id: "home", slug: "home", title: "Home", status: "publish", nodes: [{ type: "group", children: [{ type: "heading" }] },
    { type: "columns", children: [{ type: "column" }] }, { type: "table", children: [{ type: "table-row" }] }] }],
  parts: [{ id: "header", name: "Header", area: "header", nodes: [{ type: "group", props: { tag: "header" } }] }],
  templates: [{ id: "single", name: "Single", nodes: [
    { type: "group", children: [{ type: "group", children: [{ type: "heading" }] }] },
    { type: "table", children: [{ type: "table-row" }] },
  ] }],
};

describe("placing new containers", () => {
  it("adds a group inside a selected group, without mutating the original", () => {
    const target = containerPlacement(doc, "page:home/0", "page:home");
    expect(target).toMatchObject({ into: "page:home/0", relation: "inside" });
    const result = insertContainer(doc, target!, "group")!;
    expect(result.path).toBe("page:home/0/1");
    expect(getNode(result.doc, result.path)?.type).toBe("group");
    expect(getNode(doc, result.path)).toBeUndefined();
    const horizontal = insertContainer(doc, target!, "group-row")!;
    expect(getNode(horizontal.doc, horizontal.path)?.props?.layout).toBe("row");
    const constrained = insertContainer(doc, target!, "group-constrained")!;
    expect(getNode(constrained.doc, constrained.path)?.props?.layout).toBe("constrained");
    expect(insertContainer(doc, target!, "forged-layout")).toBeNull();
  });

  it("inserts adaptive grids independently of existing fixed grids and authored children", () => {
    const target = containerPlacement(doc, "page:home/0", "page:home")!;
    const result = insertContainer(doc, target, "adaptive-grid");
    expect(result?.path).toBe("page:home/0/1");
    expect(result && getNode(result.doc, result.path)).toEqual({
      type: "group", props: { layout: "adaptive-grid", gridMinCardWidth: "240" }, children: [],
    });
    expect(getNode(doc, "page:home/0/0")?.type).toBe("heading");
    expect(getNode(doc, "page:home/0/1")).toBeUndefined();
  });

  it("places a row after another row, never inside its specialized list of cells", () => {
    const target = containerPlacement(doc, "page:home/1", "page:home");
    expect(target).toMatchObject({ into: "page:home", index: 2, relation: "after" });
    const result = insertContainer(doc, target!, "25-50-25")!;
    expect(getNode(result.doc, result.path)?.children?.map((cell) => cell.props?.width))
      .toEqual(["25%", "50%", "25%"]);
  });

  it("preserves selected part scope and the active post-template fallback", () => {
    expect(containerPlacement(doc, "part:header/0", "page:home")?.into).toBe("part:header/0");
    expect(containerPlacement(doc, "", "template:single")?.into).toBe("template:single");
    expect(containerPlacement(doc, "", "template:missing")).toBeNull();
    expect(containerPlacement(doc, "page:home/0/99", "page:home")?.into).toBe("page:home");
  });

  it("anchors a canvas addition in the nested template even when another page is open", () => {
    const target = containerPlacement(doc, "template:single/0/0/0", "page:home", true);
    expect(target).toMatchObject({ into: "template:single/0/0", index: 1, relation: "after" });
    expect(insertContainer(doc, target!, "2")?.path).toBe("template:single/0/0/1");
    expect(containerPlacement(doc, "template:single/0/99", "page:home", true)).toBeNull();
    expect(containerPlacement(doc, "template:single/1/0", "page:home", true)).toBeNull();
  });

  it("creates empty 1:4 columns inside the active header, then stacks real nested boxes", () => {
    const header = containerPlacement(doc, "part:header/0", "page:home", true)!;
    const row = insertContainer(doc, header, "ratio:1:4")!;
    expect(row.path).toBe("part:header/0/0");
    expect(getNode(row.doc, row.path)?.children).toEqual([
      { type: "column", props: { width: "20%" }, children: [] },
      { type: "column", props: { width: "80%" }, children: [] },
    ]);
    const cell = containerPlacement(row.doc, row.path + "/0", "page:home", true)!;
    const identity = insertContainer(row.doc, cell, "group")!;
    expect(identity.path).toBe(row.path + "/0/0");
    const links = containerPlacement(identity.doc, row.path + "/1", "page:home", true)!;
    const nested = insertContainer(identity.doc, links, "4")!;
    expect(nested.path).toBe(row.path + "/1/0");
    expect(getNode(nested.doc, nested.path)?.children).toHaveLength(4);
    expect(nested.doc.pages).toEqual(doc.pages);
  });

  it("refuses malformed ratios and supports ordinary empty editorial boxes", () => {
    const target = containerPlacement(doc, "part:header/0", "page:home", true)!;
    for (const invalid of ["ratio:1:0", "ratio:1::4", "ratio:NaN:4", "ratio:1:4;display:none", "equal:13"]) {
      expect(insertContainer(doc, target, invalid)).toBeNull();
    }
    const result = insertContainer(doc, target, "equal:7")!;
    expect(getNode(result.doc, result.path)?.children).toEqual(Array.from({ length: 7 }, () => ({
      type: "column", children: [],
    })));
  });
});
