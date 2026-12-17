import starter from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { duplicate, getNode, insert, type Doc } from "./doc";

describe("duplicate a row as content or as an empty skeleton", () => {
  const fixture = () => insert(JSON.parse(starter) as Doc, "page:about", {
    type: "columns", props: { anchor: "row-cut", columnGap: "24px" },
    children: [
      { type: "column", props: { width: "35%" }, children: [{ type: "heading", props: { text: "Keep this content", anchor: "heading-cut" } }] },
      { type: "column", props: { width: "65%" }, children: [{ type: "paragraph", props: { text: "Keep this too" } }] },
    ],
  })!;
  it("copies content and widths below without duplicating unique public anchors", () => {
    const f = fixture();
    const r = duplicate(f.doc, f.path)!;
    const copy = getNode(r.doc, r.path)!;
    expect(copy.children?.map(n => n.props?.width)).toEqual(["35%", "65%"]);
    expect(copy.children?.[0].children?.[0].props?.text).toBe("Keep this content");
    expect(copy.props?.anchor).not.toBe("row-cut");
    expect(copy.children?.[0].children?.[0].props?.anchor).not.toBe("heading-cut");
    expect(getNode(r.doc, f.path)?.props?.anchor).toBe("row-cut");
  });
  it("copies only the empty authored column structure on request", () => {
    const f = fixture();
    const r = duplicate(f.doc, f.path, true)!;
    const copy = getNode(r.doc, r.path)!;
    expect(copy.props).toEqual({ columnGap: "24px" });
    expect(copy.children?.map(n => [n.props?.width, n.children])).toEqual([["35%", []], ["65%", []]]);
    expect(getNode(r.doc, f.path)?.children?.[0].children?.[0].props?.text).toBe("Keep this content");
    expect(duplicate(f.doc, f.path + "/0", true)).toBeNull();
  });
});
