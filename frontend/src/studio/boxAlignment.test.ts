import { describe, expect, it } from "vitest";
import type { DNode, Doc } from "./doc";
import { arrangementOf, setSelectedAlignment, supportsItemAlignment } from "./boxAlignment";

const nodes: DNode[] = [
  { type: "heading", props: { text: "Heading" } },
  { type: "image", props: { src: "assets/photo.png" } },
  { type: "button", props: { text: "Button", url: "/" } },
];
const fixture = (): Doc => ({
  schema: 1, revision: 0,
  meta: {name: "Test", version: "0.1.0", description: "", author: ""},
  tokens: {colors: [], fonts: [], fontSizes: [], contentWidth: "40rem", wideWidth: "70rem",
    base: {background: "paper", text: "ink", font: "body", lineHeight: "1.5"}},
  parts: [], templates: [], menus: [],
  pages: [{ id: "home", slug: "home", title: "Home", status: "publish", nodes: [{ type: "group", props: { layout: "row", "layout@tablet": "stack" }, children: nodes }] }],
});

describe("box alignment", () => {
  it("follows the effective layout of the editing scope", () => {
    const box = fixture().pages![0].nodes![0];
    expect(arrangementOf(box, "")).toBe("row");
    expect(arrangementOf(box, "mobile")).toBe("row");
    expect(arrangementOf(box, "desktop")).toBe("stack");
    expect(arrangementOf({ type: "columns" }, "mobile")).toBe("stack");
    expect(arrangementOf({ type: "columns", props: { mobileColumns: "keep" } }, "mobile")).toBe("row");
    expect(arrangementOf({ type: "columns" }, "desktop")).toBe("row");
    expect(arrangementOf({ type: "group", props: { layout: "constrained" } }, "")).toBeNull();
  });
  it("aligns any supported direct siblings together in one immutable edit", () => {
    const before = fixture();
    const after = setSelectedAlignment(before, "page:home/0", [nodes[0], nodes[2]], "mobile", "end");
    const children = after.pages![0].nodes![0].children!;
    expect(children.map((n) => n.props?.["alignSelf@mobile"] ?? "")).toEqual(["end", "", "end"]);
    expect(children.map((n) => n.type)).toEqual(["heading", "image", "button"]);
    expect(nodes[0].props).toEqual({ text: "Heading" });
    expect(supportsItemAlignment("image")).toBe(true);
  });
  it("refuses stale selections, unsupported children or non-flex parents without partial changes", () => {
    const before = fixture();
    expect(setSelectedAlignment(before, "page:home/0", [nodes[0], { ...nodes[1] }], "", "end")).toBe(before);
    expect(setSelectedAlignment(before, "page:home/0", [nodes[0]], "", "nope")).toBe(before);
    expect(setSelectedAlignment(before, "page:home/0/2", [nodes[0], nodes[2]], "", "end")).toBe(before);
  });
});
