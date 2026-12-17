import { describe, expect, it } from "vitest";
import { distributeColumnWidths, planColumnDistribution } from "./columnDistribution";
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
