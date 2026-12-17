import { describe, expect, it } from "vitest";
import { copiedColumnWidths, distributeColumnWidths, planColumnDistribution } from "./columnDistribution";
import { getNode, type DNode, type Doc } from "./doc";

const path = "page:home/0";
const cell = (width: string, text: string): DNode => ({
  type: "column", props: { width, padding: "1rem" }, children: [{ type: "paragraph", props: { text } }],
});
const fixture = (widths = ["20%", "35%", "15%", "30%"]): Doc => ({
  schema: 1, revision: 0, meta: {name: "Example", version: "0.1.0", description: "", author: ""},
  tokens: {colors: [], fonts: [], fontSizes: [], contentWidth: "40rem", wideWidth: "70rem",
    base: {background: "paper", text: "ink", font: "body", lineHeight: "1.5"}},
  parts: [], templates: [], menus: [],
  pages: [{ id: "home", slug: "home", title: "Home", status: "publish",
    nodes: [{ type: "columns", children: widths.map((w,i) => cell(w, "Contents "+i)) }] }],
});
const widths = (doc: Doc) => getNode(doc,path)?.children?.map(c => c.props?.width);

describe("distributing selected column widths", () => {
  it("splits only the selected shares and keeps row order and unselected widths", () => {
    const before=fixture();
    const plan=planColumnDistribution(before,path);
    expect(plan).not.toBeNull();
    const after=distributeColumnWidths(before,plan!,[3,0]);
    expect(after).not.toBeNull();
    expect(widths(after!)).toEqual(["25%","35%","15%","25%"]);
    expect(widths(before)).toEqual(["20%","35%","15%","30%"]);
    expect(getNode(after!,path)?.children?.map(c=>[c.props?.padding,c.children])).toEqual(
      getNode(before,path)?.children?.map(c=>[c.props?.padding,c.children]));
  });
  it("preserves the sum of fractional shares deterministically", () => {
    const before=fixture(["66.66%","10%","10%","13.33%"]);
    const plan=planColumnDistribution(before,path)!;
    expect(plan).not.toBeNull();
    expect(widths(distributeColumnWidths(before,plan,[0,1,2])!)).toEqual(["28.887%","28.887%","28.886%","13.33%"]);
  });
  it("refuses unsafe mixed or overridden layouts and stale or invalid selections", () => {
    expect(planColumnDistribution(fixture(["280px","35%","15%","30%"]),path)).toBeNull();
    const before=fixture();
    const plan=planColumnDistribution(before,path)!;
    expect(distributeColumnWidths(before,plan,[0])).toBeNull();
    expect(distributeColumnWidths(before,plan,[0,0,1])).toBeNull();
    expect(distributeColumnWidths(before,plan,[0,12])).toBeNull();
    const newer=fixture(["25%","30%","15%","30%"]);
    expect(distributeColumnWidths(newer,plan,[0,3])).toBeNull();
    getNode(before,path)!.children![1].props!["width@mobile"]="100%";
    expect(planColumnDistribution(before,path)).toBeNull();
  });
});

describe("copying a column's exact width", () => {
  it("keeps unselected widths when the selected targets already total the copied shares", () => {
    const plan = planColumnDistribution(fixture(["20%","15%","25%","40%"]), path)!;
    expect(copiedColumnWidths(plan, 0, [1,2], false)).toEqual({ kind: "ready", widths: [20000,20000,20000,40000] });
  });
  it("requires explicit remaining-column balance when there is a difference", () => {
    const plan = planColumnDistribution(fixture(["25%","50%","25%"]), path)!;
    expect(copiedColumnWidths(plan, 0, [1], false)).toEqual({ kind: "balance" });
    expect(copiedColumnWidths(plan, 0, [1], true)).toEqual({ kind: "ready", widths: [25000,25000,50000] });
    expect(copiedColumnWidths(plan, 0, [2], false)).toEqual({ kind: "same" });
    expect(copiedColumnWidths(plan, 1, [0], true)).toEqual({ kind: "overflow" });
  });
  it("never normalizes an incompatible all-selected copy or accepts malformed selections", () => {
    const plan = planColumnDistribution(fixture(["25%","50%","25%"]), path)!;
    expect(copiedColumnWidths(plan, 0, [1,2], true)).toEqual({ kind: "overflow" });
    expect(copiedColumnWidths(plan, 0, [0,1], true)).toEqual({ kind: "select" });
    expect(copiedColumnWidths(plan, 0, [1,1], true)).toEqual({ kind: "select" });
  });
});
