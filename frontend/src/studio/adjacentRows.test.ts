import starter from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { getNode, insert, type DNode, type Doc } from "./doc";
import { makeGrid } from "./gridShape";
import { adjacentRowPlan, insertAdjacentRow } from "./adjacentRows";

const draft = (): Doc => JSON.parse(starter);
const row = (weights: string[] = ["", ""], props: DNode["props"] = {}): DNode => ({
  type: "columns",
  props: { anchor: "safety-row", columnSeparators: "true", ...props },
  children: weights.map((width, i) => ({
    type: "column",
    props: { ...(width ? { width } : {}), anchor: `safety-column-${i}` },
    children: [{ type: "paragraph", props: { anchor: `safety-copy-${i}`, text: `Old content ${i}` } }],
  })),
});

describe("adjacent rows", () => {
  it.each([["above", 0], ["below", 1]] as const)("wraps and inserts a row %s without altering the original or unrelated siblings", (side, at) => {
    const initial = insert(draft(), "page:about", row(["75%", "25%"]), 1)!;
    const oldPage = initial.doc.pages!.find(page => page.id === "about")!;
    const oldRow = getNode(initial.doc, initial.path);
    const receipt = insertAdjacentRow(initial.doc, `${initial.path}/0/0`, side)!;
    expect(receipt.path).toBe(`${initial.path}/${at}`);
    expect(receipt.original).toBe(`${initial.path}/${1 - at}`);
    const next = receipt.doc.pages!.find(page => page.id === "about")!;
    expect(next.nodes?.slice(0, 1)).toEqual(oldPage.nodes?.slice(0, 1));
    expect(next.nodes?.slice(2)).toEqual(oldPage.nodes?.slice(2));
    expect(getNode(receipt.doc, initial.path)?.props).toEqual({ layout: "stack" });
    expect(getNode(receipt.doc, receipt.original)).toBe(oldRow);
    expect(getNode(receipt.doc, receipt.path)).toEqual({
      type: "columns", children: [
        { type: "column", props: { width: "75%" }, children: [] },
        { type: "column", props: { width: "25%" }, children: [] },
      ],
    });
    expect(getNode(initial.doc, initial.path)).toBe(oldRow);
  });

  it("adds a sibling below a row already inside a vertical Stack without a second wrapper", () => {
    const selected = row(["", "", ""]);
    const following: DNode = { type: "paragraph", props: { anchor: "following", text: "Leave me in place" } };
    const initial = insert(draft(), "page:about", {
      type: "group", props: { layout: "stack", gap: "32px", anchor: "existing-stack" }, children: [selected, following],
    })!;
    const receipt = insertAdjacentRow(initial.doc, `${initial.path}/0`, "below")!;
    expect(receipt.path).toBe(`${initial.path}/1`);
    expect(receipt.original).toBe(`${initial.path}/0`);
    expect(getNode(receipt.doc, initial.path)?.props).toEqual(getNode(initial.doc, initial.path)?.props);
    expect(getNode(receipt.doc, receipt.original)).toBe(getNode(initial.doc, receipt.original));
    expect(getNode(receipt.doc, `${initial.path}/2`)).toEqual(following);
    expect(getNode(receipt.doc, receipt.path)?.children).toEqual(
      Array.from({ length: 3 }, () => ({ type: "column", children: [] })),
    );
  });

  it("copies only supported widths and leaves mixed or fixed values untouched on the old row", () => {
    const initial = insert(draft(), "page:about", row(["240px", "", "50%"]))!;
    const receipt = insertAdjacentRow(initial.doc, initial.path, "below")!;
    expect(getNode(receipt.doc, receipt.path)?.children).toEqual(
      Array.from({ length: 3 }, () => ({ type: "column", children: [] })),
    );
    expect(getNode(receipt.doc, receipt.original)).toBe(getNode(initial.doc, initial.path));
    expect(getNode(receipt.doc, receipt.original)?.children?.map(cell => cell.props?.width))
      .toEqual(["240px", undefined, "50%"]);
  });

  it.each(["wide", "full"] as const)(
    "carries the explicit top-level %s width on the new Stack without changing the old row", width => {
      const initial = insert(draft(), "page:about", row(["", ""], { containerWidth: width }))!;
      expect(adjacentRowPlan(initial.doc, initial.path)).toBe("wrap");
      const receipt = insertAdjacentRow(initial.doc, initial.path, "above")!;
      expect(getNode(receipt.doc, initial.path)?.props).toEqual({ layout: "stack", containerWidth: width });
      expect(getNode(receipt.doc, receipt.original)).toBe(getNode(initial.doc, initial.path));
      expect(getNode(receipt.doc, receipt.original)?.props?.containerWidth).toBe(width);
      expect(getNode(receipt.doc, receipt.path)?.props).toBeUndefined();
    },
  );

  it.each([{ "boxWidth@tablet": "40vw" }, { minWidth: "480px" }, { advancedCss: "max-width: 95%" }])(
    "refuses to relocate a row with unproven custom sizing: %j", props => {
      const initial = insert(draft(), "page:about", row(["", ""], props))!;
      expect(adjacentRowPlan(initial.doc, initial.path)).toBe("width-sensitive");
      expect(insertAdjacentRow(initial.doc, initial.path, "above")).toBeNull();
      expect(getNode(initial.doc, initial.path)?.props).toMatchObject(props);
    },
  );

  it("refuses unproven nested width carriers or custom rules", () => {
    const nested = insert(draft(), "page:about", { type: "group", children: [row(["", ""], { containerWidth: "full" })] })!;
    expect(adjacentRowPlan(nested.doc, `${nested.path}/0`)).toBe("width-sensitive");
    const withCSS = draft();
    withCSS.site = { ...withCSS.site, customCss: ".content > .columns { width: 80%; }" };
    const custom = insert(withCSS, "page:about", row(["", ""], { containerWidth: "wide" }))!;
    expect(adjacentRowPlan(custom.doc, custom.path)).toBe("width-sensitive");
  });

  it("inserts into an ordinary column without changing its dimensions or other children", () => {
    const outer = row(["50%", "50%"]);
    outer.children![0].children!.push(row());
    const initial = insert(draft(), "page:about", outer)!;
    const path = `${initial.path}/0/1`;
    const receipt = insertAdjacentRow(initial.doc, path, "below")!;
    expect(getNode(receipt.doc, `${initial.path}/0`)?.props?.width).toBe("50%");
    expect(getNode(receipt.doc, `${initial.path}/0/0`)?.props?.text).toBe("Old content 0");
    expect(receipt.original).toBe(`${path}/0`);
  });

  it("does not replace a row in a horizontal Group, a managed slot, or a non-page owner", () => {
    for (const props of [{ layout: "row" }, { layout: "stack", sectionSlot: "body" }]) {
      const initial = insert(draft(), "page:about", { type: "group", props, children: [row()] })!;
      expect(adjacentRowPlan(initial.doc, `${initial.path}/0`)).toBe("restricted");
      expect(insertAdjacentRow(initial.doc, `${initial.path}/0`, "below")).toBeNull();
    }
    const grid = makeGrid({ columns: 2, rows: 1 })!;
    grid.children![0].children = [row()];
    const inGrid = insert(draft(), "page:about", grid)!;
    expect(adjacentRowPlan(inGrid.doc, `${inGrid.path}/0/0`)).toBe("restricted");
    expect(insertAdjacentRow(inGrid.doc, `${inGrid.path}/0/0`, "above")).toBeNull();
    const inHeader = insert(draft(), "part:header", row())!;
    expect(adjacentRowPlan(inHeader.doc, inHeader.path)).toBe("restricted");
    expect(insertAdjacentRow(inHeader.doc, inHeader.path, "below")).toBeNull();
  });

  it("does not interpret an empty path segment or stale descendant as a valid row", () => {
    const initial = insert(draft(), "page:about", row())!;
    expect(adjacentRowPlan(initial.doc, `${initial.path}/`)).toBe("unavailable");
    expect(insertAdjacentRow(initial.doc, `${initial.path}/0/99`, "above")).toBeNull();
  });
});
