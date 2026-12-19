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

  it("never falls back to nearby insertion, including a lookalike replacement or invalid choice", () => {
    const { doc, path, target } = fixture({ type: "group" });
    expect(addCanvasContent(doc, path, target, "table-cell")).toBeNull();
    expect(addCanvasContent(doc, path + "/0", target, "paragraph")).toBeNull();
    expect(addCanvasContent(structuredClone(doc), path, target, "paragraph")).toBeNull();
    const acknowledged = { ...doc, revision: doc.revision + 1 };
    expect(addCanvasContent(acknowledged, path, target, "paragraph")?.doc.revision).toBe(acknowledged.revision);
  });

  it("does not intercept locked structural slots, columns without a row, or noncanonical paths", () => {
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
