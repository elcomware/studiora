import { describe, expect, it } from "vitest";
import type { DNode } from "./doc";
import { planListTypeChange } from "./listTypePlan";

const item = (text: string, rich = "", children?: DNode[]): DNode => ({
  type: "list-item", props: rich ? { text, rich } : { text }, ...(children ? { children } : {}),
});
const list = (children: DNode[], props: DNode["props"] = {}): DNode => ({ type: "list", props, children });
const labels = (n: DNode) => n.children?.map(x => x.props?.text);
const start = (n: DNode) => n.props?.start ?? "(default)";

describe("planListTypeChange", () => {
  it("slices only one native list, preserves actual nested items and gives the original anchor to the first segment only", () => {
    const rich = item("Repeated", '<a href="#original"><strong>Repeated</strong></a>', [
      list([item("Nested")], {ordered: "true", start: "5"}),
    ]);
    const original = list([item("A"), rich, item("Repeated"), item("D"), item("E")],
      { anchor: "original", ordered: "true", reversed: "true", start: "9", numberStyle: "upper-roman", listColumns: "2" });
    const snapshot = structuredClone(original);
    const result = planListTypeChange(original, { first: 1, last: 2, picked: 2, kind: "bullets" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sections.map(labels)).toEqual([["A"], ["Repeated", "Repeated"], ["D", "E"]]);
    expect(result.sections.map(start)).toEqual(["9", "(default)", "6"]);
    expect(result.sections.map(x => x.props?.anchor ?? null)).toEqual(["original", null, null]);
    expect(result.sections.map(x => x.props?.reversed ?? null)).toEqual(["true", null, "true"]);
    expect(result.sections.map(x => x.props?.listColumns)).toEqual(["2", "2", "2"]);
    expect(result.sections[1].children?.[0]).toBe(rich);
    expect(result.selection).toEqual([1, 1]);
    expect(original).toEqual(snapshot);
  });

  it("calculates a reversed default from the original item count, including the first and last choices", () => {
    const original = list(["A","B","C","D","E"].map(x => item(x)), { ordered: "true", reversed: "true", anchor: "original" });
    const a = planListTypeChange(original, {first: 0, last: 0, picked: 0, kind: "bullets"});
    const b = planListTypeChange(original, {first: 4, last: 4, picked: 2, kind: "bullets"});
    expect(a.ok).toBe(true); expect(b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(a.sections.map(start)).toEqual(["(default)", "(default)"]);
    expect(a.sections[1].children).toHaveLength(4); // default reversed therefore starts at 4.
    expect(a.sections[0].props?.anchor).toBe("original");
    expect(b.sections.map(start)).toEqual(["5", "(default)"]);
    expect(b.selection).toEqual([1, 0]);
  });

  it("starts only the new partial numbered run at 1 instead of inheriting dormant numbering", () => {
    const original = list(["A","B","C"].map(x => item(x)), { start: "40", reversed: "true", numberStyle: "upper-roman", marker: "circle" });
    const a = planListTypeChange(original, {first: 1, last: 1, picked: 1, kind: "numbers"});
    expect(a.ok).toBe(true); if (!a.ok) return;
    expect(a.sections[1].props).toEqual({ ordered: "true", marker: "circle" });
    expect(a.sections[0].props).toEqual(original.props);
    expect(a.sections[2].props).toEqual(original.props);
  });

  it("uses current whole-list semantics without splitting or deleting dormant settings", () => {
    const original = list([item("A"), item("B")], { anchor: "whole", ordered: "true", start: "4", reversed: "true" });
    const a = planListTypeChange(original, { first: 0, last: 1, picked: 1, kind: "bullets" });
    expect(a.ok).toBe(true); if (!a.ok) return;
    expect(a.sections).toEqual([{ ...original, props: { anchor: "whole", start: "4", reversed: "true" }}]);
    expect(a.selection).toEqual([0,1]);
  });

  it("refuses attempts that would invent a numbered segment start outside the contract", () => {
    for (const props of [{start:"999999", ordered:"true"},{start:"1", ordered:"true",reversed:"true"}]) {
      const original = list([item("A"), item("B"), item("C")],props);
      expect(planListTypeChange(original,{first:0,last:0,picked:0,kind:"bullets"}))
        .toEqual({ok:false,reason:"unrepresentable-start"});
    }
  });

  it("guards direct sample rows, invalid bounds, and same-type requests", () => {
    const sample = list([item("A"),{type:"list-item",props:{text:"Example",sectionSample:"true"}},item("C")]);
    expect(planListTypeChange(sample,{first:0,last:0,picked:0,kind:"numbers"})).toEqual({ok:false,reason:"sample"});
    expect(planListTypeChange(sample,{first:0,last:2,picked:1,kind:"numbers"}).ok).toBe(true);
    for (const [first,last] of [[-1,1],[0,3],[2,1],[.5,1]]) {
      expect(planListTypeChange(sample,{first,last,picked:0,kind:"numbers"})).toEqual({ok:false,reason:"invalid-range"});
    }
    expect(planListTypeChange(sample,{first:0,last:0,picked:0,kind:"bullets"})).toEqual({ok:false,reason:"same-type"});
  });
});
