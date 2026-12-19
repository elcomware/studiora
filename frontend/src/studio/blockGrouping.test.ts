import { describe, expect, it } from "vitest";
import simple from "../../../starters/designs/simple.json?raw";
import { captureGrouping, captureGroupingRange, groupCaptured, ungroupBlock } from "./blockGrouping";
import { getNode, type DNode, type Doc } from "./doc";

const block = (text: string, anchor?: string): DNode => ({
  type: "paragraph", props: { text, ...(anchor ? { anchor } : {}) },
});
const root = "page:home";
function fixture(nodes: DNode[]) {
  const doc = JSON.parse(simple) as Doc;
  doc.pages!.find(page => page.id === "home")!.nodes = nodes;
  return doc;
}

describe("wrap and unwrap an exact authored sibling range", () => {
  it("keeps source order, anchors, and unrelated identities when wrapping at page root", () => {
    const a = block("Before"), b = block("Second", "saved-anchor"), c = block("Third"), d = block("After");
    const doc = fixture([a, b, c, d]);
    const before = JSON.stringify(doc);
    const capture = captureGrouping(doc, [root + "/2", root + "/1"])!;
    const acknowledged = { ...doc, revision: doc.revision + 1 };
    const result = groupCaptured(acknowledged, capture)!;
    expect(result?.path).toBe(root + "/1");
    expect(result.doc.revision).toBe(acknowledged.revision);
    expect(getNode(result.doc, root + "/0")).toBe(a);
    expect(getNode(result.doc, root + "/2")).toBe(d);
    const wrapped = getNode(result.doc, result.path)!;
    expect(wrapped).toEqual({ type: "group", props: { layout: "stack" }, children: [b, c] });
    expect(wrapped.children![0]).toBe(b);
    expect(wrapped.children![1]).toBe(c);
    expect(JSON.stringify(doc)).toBe(before);
    const restored = ungroupBlock(result.doc, result.path, wrapped)!;
    expect(restored.path).toBe(root + "/1");
    expect(getNode(restored.doc, root + "/1")).toBe(b);
    expect(restored.doc).toEqual(acknowledged);
  });

  it("uses the named compatible layout, edits one nested parent and never moves a neighbor", () => {
    const a = block("Keep"), b = block("Inside");
    const doc = fixture([
      { type: "group", children: [a, b] },
      { type: "group", children: [block("Independent")] },
    ]);
    const neighbor = getNode(doc, root + "/1");
    const selected = root + "/0/1";
    const captured = captureGrouping(doc, [selected])!;
    const grouped = groupCaptured(doc, captured, "row")!;
    expect(grouped?.path).toBe(selected);
    expect(getNode(grouped.doc, selected)?.props).toEqual({ layout: "row" });
    expect(getNode(grouped.doc, selected + "/0")).toBe(b);
    expect(getNode(grouped.doc, root + "/0/0")).toBe(a);
    expect(getNode(grouped.doc, root + "/1")).toBe(neighbor);
    const wrapper = getNode(grouped.doc, grouped.path)!;
    expect(ungroupBlock(grouped.doc, grouped.path, wrapper)?.doc).toEqual(doc);
  });

  it("refuses gaps, duplicates, malformed paths, mixed owners, and replaced captured nodes", () => {
    const doc = fixture([block("One"), block("Two"), block("Three"), { type: "group", children: [block("Nested")] }]);
    for (const paths of [
      [], [root + "/0", root + "/2"], [root + "/0", root + "/0"], [root + "/00"],
      [root + "/8"], [root + "/0", root + "/3/0"], [root + "/0", "page:other/0"],
    ]) expect(captureGrouping(doc, paths)).toBeNull();
    const capture = captureGrouping(doc, [root + "/0", root + "/1"])!;
    expect(groupCaptured(structuredClone(doc), capture)).toBeNull();
    const replaced = fixture([getNode(doc, root + "/0")!, block("Two"), block("Three")]);
    expect(groupCaptured(replaced, capture)).toBeNull();
  });

  it("chooses real contiguous siblings between endpoints, regardless of direction, and fails closed", () => {
    const nested: DNode = { type: "group", children: [block("After"), block("Middle"), block("Before")] };
    const doc = fixture([nested, block("Separate"), { type: "group", props: { layout: "adaptive-grid" } }, block("Last")]);
    expect(captureGroupingRange(doc, root + "/0/2", root + "/0/0")?.paths)
      .toEqual([root + "/0/0", root + "/0/1", root + "/0/2"]);
    expect(captureGroupingRange(doc, root + "/1", root + "/1")?.paths).toEqual([root + "/1"]);
    expect(captureGroupingRange(doc, root + "/1", root + "/3")).toBeNull();
    expect(captureGroupingRange(doc, root + "/0/1", root + "/1")).toBeNull();
    expect(captureGroupingRange(doc, root + "/0/1", root + "/0/9007199254740992")).toBeNull();
  });

  it("does not restructure native typed lists, recipes, fixed grids or image-text runs", () => {
    const grid: DNode = { type: "group", props: { layout: "grid", gridColumns: "1", gridRows: "1" },
      children: [{ type: "group", props: { gridCell: "true" }, children: [block("Do not move")] }] };
    const doc = fixture([
      { type: "list", children: [{ type: "list-item", props: { text: "List item" } }] },
      { type: "group", props: { sectionSlot: "body" }, children: [block("Recipe")] }, grid,
      { type: "group", props: { imageTextSequence: "12345678901234567890123456789012" }, children: [block("Sequence")] },
    ]);
    for (const at of ["/0/0", "/1", "/1/0", "/2", "/2/0", "/2/0/0", "/3", "/3/0"])
      expect(captureGrouping(doc, [root + at])).toBeNull();
  });

  it.each([
    { faqMode: "single" }, { galleryLayout: "carousel" }, { pricingData: "pricing" },
    { layout: "adaptive-grid" }, { gridFollowParentColumns: "true" },
  ])("does not insert a generic wrapper into a dedicated renderer (%o)", props => {
    const doc = fixture([{ type: "group", props, children: [block("Dedicated renderer")] }]);
    expect(captureGrouping(doc, [root + "/0"])).toBeNull();
    expect(captureGrouping(doc, [root + "/0/0"])).toBeNull();
  });

  it("does not unwrap styled, semantic, anchored, empty or stale containers", () => {
    const doc = fixture([
      { type: "group", props: { layout: "stack", anchor: "keep" }, children: [block("Anchor")] },
      { type: "group", props: { tag: "section" }, children: [block("Landmark")] },
      { type: "group", props: { gap: "1rem" }, children: [block("Space")] },
      { type: "group", props: { layout: "row", alignItems: "center" }, children: [block("Aligned horizontal")] },
      { type: "group", props: { layout: "stack" }, children: [] },
      { type: "group", props: { layout: "stack" }, children: [block("Plain")] },
    ]);
    for (const at of ["/0", "/1", "/2", "/3", "/4"])
      expect(ungroupBlock(doc, root + at, getNode(doc, root + at)!)).toBeNull();
    const plain = getNode(doc, root + "/5")!;
    expect(ungroupBlock(doc, root + "/5", structuredClone(plain))).toBeNull();
    expect(ungroupBlock(doc, root + "/5", plain)?.path).toBe(root + "/5");
  });
});
