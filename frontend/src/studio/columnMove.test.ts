import starter from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { canMoveTo, getNode, insert, moveDestinations, moveTo, type DNode, type Doc } from "./doc";

const row = (label: string, widths: string[]): DNode => ({
  type: "columns", props: { anchor: label },
  children: widths.map((width, i) => ({
    type: "column", props: { anchor: `${label}-${i}`, ...(width ? { width } : {}) },
    children: [{ type: "paragraph", props: { text: `${label} cell ${i}` } }],
  })),
});

function fixture(a: string[], b: string[]) {
  const source = insert(JSON.parse(starter) as Doc, "page:about", row("source", a))!;
  const target = insert(source.doc, "page:about", row("target", b))!;
  return { doc: target.doc, from: source.path, to: target.path };
}

const widthsOf = (doc: Doc, path: string) => getNode(doc, path)?.children?.map(c => c.props?.width);

describe("moving columns without damaging either row", () => {
  it.each([
    { a: [""], b: ["", ""], limit: "last source cell" },
    { a: ["", ""], b: Array(12).fill(""), limit: "full destination" },
    { a: ["50%", "50%"], b: ["", ""], limit: "mixed layout modes" },
    { a: ["240px", "60%"], b: ["50%", "50%"], limit: "fixed width" },
  ])("hides and refuses a cross-row move with $limit", ({ a, b }) => {
    const { doc, from, to } = fixture(a, b);
    const source = `${from}/0`, target = `${to}/0`;
    expect(canMoveTo(doc, source, target, "after")).toBe(false);
    expect(moveDestinations(doc, source)).not.toContainEqual({ path: target, position: "after" });
    expect(moveTo(doc, source, target, "after")).toBeNull();
  });

  it("normalizes the survivors and splits only the destination donor, retaining anchored content", () => {
    const { doc, from, to } = fixture(["25%", "50%", "25%"], ["50.000%", "50%"]);
    const result = moveTo(doc, `${from}/1`, `${to}/1`, "before")!;
    expect(result.path).toBe(`${to}/1`);
    expect(widthsOf(result.doc, from)).toEqual(["50%", "50%"]);
    expect(widthsOf(result.doc, to)).toEqual(["50.000%", "25%", "25%"]);
    expect(getNode(result.doc, result.path)?.props?.anchor).toBe("source-1");
    expect(getNode(result.doc, `${result.path}/0`)?.props?.text).toBe("source cell 1");
    expect(widthsOf(doc, from)).toEqual(["25%", "50%", "25%"]);
  });

  it("does not offer an unmarked donor for weighted row-level append", () => {
    const { doc, from, to } = fixture(["25%", "50%", "25%"], ["50%", "50%"]);
    expect(canMoveTo(doc, `${from}/1`, to, "inside")).toBe(false);
    expect(moveTo(doc, `${from}/1`, to, "inside")).toBeNull();
  });

  it("keeps exact recurring totals and assigns the residual thousandth stably", () => {
    const { doc, from, to } = fixture(["33.33%", "33.33%", "16.665%", "16.665%"], ["66.66%", "33.33%"]);
    const result = moveTo(doc, `${from}/1`, `${to}/1`, "after")!;
    expect(widthsOf(result.doc, from)).toEqual(["49.995%", "24.998%", "24.997%"]);
    expect(widthsOf(result.doc, to)).toEqual(["66.66%", "16.665%", "16.665%"]);
  });

  it("retains authored widths and order of anchors during same-row reordering", () => {
    const { doc, from } = fixture(["25.000%", "50%", "25%"], ["", ""]);
    const result = moveTo(doc, `${from}/0`, `${from}/2`, "after")!;
    expect(widthsOf(result.doc, from)).toEqual(["50%", "25%", "25.000%"]);
    expect(getNode(result.doc, result.path)?.props?.anchor).toBe("source-0");
  });

  it("keeps all-auto rows automatic without writing new widths", () => {
    const { doc, from, to } = fixture(["", "", ""], ["", ""]);
    const result = moveTo(doc, `${from}/0`, to, "inside")!;
    expect(result.path).toBe(`${to}/2`);
    expect(widthsOf(result.doc, from)).toEqual([undefined, undefined]);
    expect(widthsOf(result.doc, to)).toEqual([undefined, undefined, undefined]);
  });
});
