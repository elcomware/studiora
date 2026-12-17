import starter from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { getNode, insert, setProp, type DNode, type Doc } from "./doc";
import { measurePair, planColumnPair, dragColumnPair, stepColumnPair, commitColumnPair } from "./columnPairResize";

const doc = (): Doc => JSON.parse(starter);
const fixture = (widths: string[], extras: Record<string, string> = {}) => insert(doc(), "page:about", {
  type: "columns", props: { anchor: "retained-row", gap: "24px", ...extras },
  children: widths.map((width, i): DNode => ({
    type: "column", props: { anchor: `old-cell-${i}`, ...(width ? { width } : {}) },
    children: [{ type: "paragraph", props: { text: `Copy ${i}` } }],
  })),
})!;

const ltr = [{ left: 20, right: 220, top: 40, bottom: 220 }, { left: 244, right: 544, top: 40, bottom: 220 }] as const;
const rtl = [ltr[1], ltr[0]] as const;

describe("adjacent column resizing", () => {
  it("changes one pair in a proportional row and preserves older authored widths, content and sibling identity", () => {
    const f = fixture(["25.000%", "50%", "25%"]);
    const original = getNode(f.doc, f.path)!;
    const plan = planColumnPair(f.doc, f.path, 1)!;
    expect([plan.first, plan.total, plan.prefix]).toEqual([50000, 75000, 25000]);
    const next = commitColumnPair(f.doc, plan, 46000)!;
    const row = getNode(next, f.path)!;
    expect(row.props).toEqual(original.props);
    expect(row.children?.map(c => c.props?.width)).toEqual(["25.000%", "46%", "29%"]);
    expect(row.children?.map(c => c.props?.anchor)).toEqual(["old-cell-0", "old-cell-1", "old-cell-2"]);
    expect(row.children?.map(c => c.children?.[0]?.props?.text)).toEqual(["Copy 0", "Copy 1", "Copy 2"]);
    expect(row.children?.[0]).toBe(original.children?.[0]);
    expect(getNode(f.doc, f.path)?.children?.[1].props?.width).toBe("50%");
  });

  it("treats exactly two automatic columns as equal without a write until a user changes the split", () => {
    const f = fixture(["", ""]);
    const plan = planColumnPair(f.doc, f.path, 0)!;
    expect([plan.first, plan.total]).toEqual([50000, 100000]);
    expect(commitColumnPair(f.doc, plan, 50000)).toBeNull();
    expect(getNode(commitColumnPair(f.doc, plan, 55000)!, f.path)?.children?.map(c => c.props?.width)).toEqual(["55%", "45%"]);
  });

  it.each([
    ["", "", ""], ["40%", "", "25%"], ["240px", "60%"], ["0%", "100%"], ["38%", "48%"],
  ])("never silently normalizes unsupported widths %j", (...widths: string[]) => {
    const f = fixture(widths);
    expect(planColumnPair(f.doc, f.path, 0)).toBeNull();
  });

  it("does not act on a stale row or invalid position even with a previous drag plan", () => {
    const f = fixture(["66.66%", "33.33%"]);
    const plan = planColumnPair(f.doc, f.path, 0)!;
    expect(plan.total).toBe(99990);
    expect(planColumnPair(f.doc, `${f.path}/`, 0)).toBeNull();
    expect(planColumnPair(f.doc, f.path, 1)).toBeNull();
    expect(commitColumnPair(setProp(f.doc, `${f.path}/0/0`, "text", "later edit"), plan, 40000)).toBeNull();
    expect(commitColumnPair(f.doc, plan, 99990)).toBeNull();
    expect(commitColumnPair(f.doc, plan, Number.NaN)).toBeNull();
  });

  it("uses the two rendered widths, not the gap, and follows visual RTL while source order stays fixed", () => {
    const f = fixture(["25%", "50%", "25%"]);
    const plan = planColumnPair(f.doc, f.path, 1)!;
    const normal = measurePair(plan, ltr[0], ltr[1], "ltr", 0.8)!;
    const reverse = measurePair(plan, rtl[0], rtl[1], "rtl", 0.8)!;
    expect([normal.span, normal.boundary, reverse.span, reverse.boundary]).toEqual([500, 232, 500, 232]);
    expect(dragColumnPair(plan, normal, 40, true)).toBe(57500);
    expect(dragColumnPair(plan, reverse, 40, true)).toBe(42500);
    expect(stepColumnPair(plan, normal, 50000, "ArrowLeft")).toBe(49000);
    expect(stepColumnPair(plan, reverse, 50000, "ArrowLeft", true)).toBe(55000);
  });

  it("snaps near twelfths and common local splits but Alt keeps a precise drag", () => {
    const f = fixture(["50%", "50%"]);
    const plan = planColumnPair(f.doc, f.path, 0)!;
    const frame = measurePair(plan, ltr[0], ltr[1], "ltr", 1)!;
    // 80px is 16 points in 500px: nearby grid snap is 66 2/3%.
    expect(dragColumnPair(plan, frame, 80, false)).toBe(66667);
    expect(dragColumnPair(plan, frame, 80, true)).toBe(66000);
    const weighted = fixture(["25%", "50%", "25%"]);
    const narrow = planColumnPair(weighted.doc, weighted.path, 1)!;
    const local = measurePair(narrow, ltr[0], ltr[1], "ltr", 1)!;
    expect(dragColumnPair(narrow, local, -81, false)).toBe(37500);
    expect(dragColumnPair(narrow, local, -81, true)).toBe(37850);
    expect(dragColumnPair(narrow, local, 0, false)).toBe(50000);
  });

  it("snaps to measured physical guides only when they are visible and reachable", () => {
    const f = fixture(["25%", "50%", "25%"]);
    const plan = planColumnPair(f.doc, f.path, 1)!;
    for (const scale of [0.5, 1, 1.5, 2]) {
      const left = measurePair(plan, ltr[0], ltr[1], "ltr", scale)!;
      const right = measurePair(plan, rtl[0], rtl[1], "rtl", scale)!;
      expect(dragColumnPair(plan, left, 66 * scale - 3, false, [298])).toBe(59900);
      expect(dragColumnPair(plan, right, 66 * scale + 3, false, [298])).toBe(40100);
      expect(dragColumnPair(plan, left, 66 * scale - 3, true, [298])).not.toBe(59900);
      expect(dragColumnPair(plan, left, 66 * scale + 7, false, [298])).not.toBe(59900);
      expect(dragColumnPair(plan, left, 900 * scale, false, [1133])).toBe(left.maximum);
    }
  });

  it("clamps both columns to a visible minimum and rejects overlaps or a mobile stack", () => {
    const f = fixture(["50%", "50%"]);
    const plan = planColumnPair(f.doc, f.path, 0)!;
    const frame = measurePair(plan, ltr[0], ltr[1], "ltr", 1)!;
    expect([frame.minimum, frame.maximum]).toEqual([9600, 90400]);
    expect(dragColumnPair(plan, frame, -10000, true)).toBe(9600);
    expect(stepColumnPair(plan, frame, 50000, "End")).toBe(90400);
    expect(measurePair(plan, ltr[0], { ...ltr[0], top: 250, bottom: 420 }, "ltr", 1)).toBeNull();
    expect(measurePair(plan, ltr[0], { ...ltr[1], left: 200 }, "ltr", 1)).toBeNull();
    const sliver = { left: 0, right: 39, top: 20, bottom: 220 };
    expect(measurePair(plan, sliver, { ...sliver, left: 51, right: 90 }, "ltr", 1)).toBeNull();
  });
});
