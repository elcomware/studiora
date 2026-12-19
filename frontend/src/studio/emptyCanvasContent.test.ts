import simple from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { getNode, type DNode, type Doc } from "./doc";
import { addCanvasContent, canvasContentChoices, canvasContentTarget } from "./emptyCanvasContent";

function fixture(target: DNode, wrap = false) {
  const doc = JSON.parse(simple) as Doc;
  const page = doc.pages![0];
  const path = `page:${page.id}/${page.nodes!.length}`;
  page.nodes!.push(wrap ? { type: "columns", children: [target] } : target);
  return { doc, path: path + (wrap ? "/0" : ""), target };
}

describe("adding content inside an exact canvas box", () => {
  it.each([["group", false], ["column", true]] as const)("adds one legal child inside a selected %s without changing its siblings", (type, wrap) => {
    const { doc, path, target } = fixture({ type, children: [] }, wrap);
    expect(canvasContentTarget(doc, path)).toBe(target);
    const before = JSON.stringify(doc);
    const result = addCanvasContent(doc, path, target, "heading")!;
    expect(result.path).toBe(path + "/0");
    expect(getNode(result.doc, result.path)?.type).toBe("heading");
    expect(getNode(result.doc, path)?.children).toHaveLength(1);
    expect(JSON.stringify(doc)).toBe(before);
    expect(canvasContentTarget(result.doc, path)).not.toBe(target);
    expect(addCanvasContent(result.doc, path, target, "paragraph")).toBeNull();
  });

  it("lists only legal quick choices, filters both languages, and prioritises valid recents", () => {
    const { doc, path, target } = fixture({ type: "group", children: [{ type: "paragraph", props: { text: "Keep me" } }] });
    expect(canvasContentTarget(doc, path)).toBe(target);
    const recent = ["quote", "table-row", "quote", "image"];
    expect(canvasContentChoices(doc, path, target, "", recent).slice(0, 3).map(option => option.type)).toEqual(["quote", "image", "heading"]);
    expect(canvasContentChoices(doc, path, target, "TÎTRE").map(option => option.type)).toEqual(["heading"]);
    expect(canvasContentChoices(doc, path, target, "table row", recent)).toEqual([]);
    const result = addCanvasContent(doc, path, target, "quote");
    expect(getNode(result!.doc, path)?.children?.map(child => child.type)).toEqual(["paragraph", "quote"]);
    expect(getNode(doc, path)?.children).toHaveLength(1);
  });

  it.each([
    ["list", "list-item"], ["description-list", "description-item"],
    ["slideshow", "slide"], ["social-links", "social-link"],
  ])("shows only the legal child for %s, despite unrelated recents", (type, child) => {
    const { doc, path, target } = fixture({ type });
    expect(canvasContentTarget(doc, path)).toBe(target);
    expect(canvasContentChoices(doc, path, target, "", ["heading", "quote"]).map(choice => choice.type)).toEqual([child]);
    expect(addCanvasContent(doc, path, target, "heading")).toBeNull();
    const result = addCanvasContent(doc, path, target, child);
    expect(result?.path).toBe(path + "/0");
    expect(getNode(result!.doc, path)?.children?.[0]?.type).toBe(child);
    expect(getNode(doc, path)?.children).toBeUndefined();
  });

  it.each([
    ["description-list", "liste de definitions", ["description-item"]],
    ["icon", "icone", []],
    ["slideshow", "diaporama", ["slide", "slide"]],
  ] as const)("inserts the native %s starter exactly once, with its authored children", (type, query, childTypes) => {
    const { doc, path, target } = fixture({ type: "group", children: [{ type: "paragraph", props: { text: "Keep me" } }] });
    const before = JSON.stringify(doc);
    expect(canvasContentChoices(doc, path, target, query).map(choice => choice.type)).toEqual([type]);
    const result = addCanvasContent(doc, path, target, type);
    expect(result?.path).toBe(path + "/1");
    const added = getNode(result!.doc, result!.path);
    expect(added?.type).toBe(type);
    expect(added?.children?.map(child => child.type) ?? []).toEqual(childTypes);
    expect(getNode(result!.doc, path)?.children?.[0]?.props?.text).toBe("Keep me");
    expect(JSON.stringify(doc)).toBe(before);
  });

  it("keeps safe options in open content and restricts widget areas to their scope", () => {
    for (const type of ["slide", "details"]) {
      const { doc, path, target } = fixture({ type });
      expect(canvasContentChoices(doc, path, target, "TÎTRE").map(choice => choice.type)).toEqual(["heading"]);
    }
    const area: DNode = { type: "area", props: { name: "tools" } };
    const { doc, path } = fixture(area);
    expect(canvasContentTarget(doc, path)).toBeUndefined();
    doc.parts = [...doc.parts ?? [], { id: "tools", name: "Tools", area: "sidebar", nodes: [area] }];
    expect(addCanvasContent(doc, "part:tools/0", area, "heading")?.path).toBe("part:tools/0/0");
  });

  it("uses the exact uncovered grid cell instead of redirecting to the first", () => {
    const cell = (props: Record<string, string> = {}): DNode => ({ type: "group", props: { gridCell: "true", ...props } });
    const { doc, path, target } = fixture({ type: "group", props: { layout: "grid", gridColumns: "2", gridRows: "2" },
      children: [cell({ gridColumnSpan: "2", anchor: "wide" }), cell(), cell({ anchor: "chosen" }), cell({ anchor: "other" })] });
    expect(canvasContentTarget(doc, path)).toBeUndefined();
    expect(canvasContentTarget(doc, path + "/1")).toBeUndefined();
    expect(canvasContentTarget(doc, path + "/2")).toBe(target.children![2]);
    expect(addCanvasContent(doc, path, target, "heading")).toBeNull();
    const result = addCanvasContent(doc, path + "/2", target.children![2], "heading");
    expect(result?.path).toBe(path + "/2/0");
    expect(getNode(result!.doc, path + "/0")?.children).toBeUndefined();
    expect(getNode(result!.doc, path + "/2")?.children?.[0]?.type).toBe("heading");
    expect(getNode(result!.doc, path + "/3")?.children).toBeUndefined();
    expect(target.children![2].children).toBeUndefined();
    expect(canvasContentTarget(doc, path + "/02")).toBeUndefined();
    const invalid = structuredClone(doc);
    getNode(invalid, path)!.children![1].props!.anchor = "covered-authored-content";
    expect(canvasContentTarget(invalid, path + "/2")).toBeUndefined();
  });

  it("never falls back to nearby insertion, including a lookalike replacement or invalid choice", () => {
    const { doc, path, target } = fixture({ type: "group" });
    expect(addCanvasContent(doc, path, target, "table-cell")).toBeNull();
    expect(addCanvasContent(doc, path + "/0", target, "paragraph")).toBeNull();
    expect(addCanvasContent(structuredClone(doc), path, target, "paragraph")).toBeNull();
    const acknowledged = { ...doc, revision: doc.revision + 1 };
    expect(addCanvasContent(acknowledged, path, target, "paragraph")?.doc.revision).toBe(acknowledged.revision);
  });

  it("does not intercept locked slots, orphaned cells, columns without a row, or noncanonical paths", () => {
    for (const target of [
      { type: "paragraph" }, { type: "column" }, { type: "group", props: { gridCell: "true" } },
      { type: "group", props: { sectionSlot: "body" } }, { type: "group", props: { sectionCategory: "faq" } },
      { type: "group", props: { layout: "grid" } },
    ]) {
      const { doc, path } = fixture(target);
      expect(canvasContentTarget(doc, path)).toBeUndefined();
    }
    const { doc, path } = fixture({ type: "group" });
    expect(canvasContentTarget(doc, path.replace(/\/(\d+)$/, "/0$1"))).toBeUndefined();
  });
});
