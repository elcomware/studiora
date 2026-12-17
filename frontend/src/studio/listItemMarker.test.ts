import { expect, it } from "vitest";
import { getNode, type Doc } from "./doc";
import { itemMarkerMode, updateItemMarker } from "./listItemMarker";

const list = (props = {}) => ({ type: "list", props, children: [
  { type: "list-item", props: { text: "Included" } },
  { type: "list-item", props: { text: "Not included", rich: "<strong>Not included</strong>" } },
] });
const doc = (props = {}) => ({ schema: 4, revision: 5, pages: [{ id: "home", nodes: [list(props)] }] }) as unknown as Doc;
const at = "page:home/0/1";

it("writes a known override without altering inherited neighbours or the item's rich content", () => {
  const base = doc(), selected = getNode(base, at)!;
  expect(itemMarkerMode(base, at)).toBe("active");
  const next = updateItemMarker(base, at, selected, "cross");
  expect(getNode(next, at)?.props).toEqual({ ...selected.props, itemMarker: "cross" });
  expect(getNode(next, "page:home/0/0")).toBe(getNode(base, "page:home/0/0"));
  expect(updateItemMarker(base, at, selected, "url(no)")).toBe(base);
  expect(updateItemMarker(next, at, selected, "")).toBe(next);
  expect(getNode(updateItemMarker(next, at, getNode(next, at)!, ""), at)?.props).toEqual(selected.props);
});

it("doesn't put marks on native numbering or inline separators but can clear a dormant choice", () => {
  for (const props of [{ ordered: "true", reversed: "true" }, { listInlineSeparator: "dot" }]) {
    const base = doc(props), selected = getNode(base, at)!;
    expect(itemMarkerMode(base, at)).toBe("hidden");
    expect(updateItemMarker(base, at, selected, "check")).toBe(base);
    selected.props!.itemMarker = "cross";
    expect(itemMarkerMode(base, at)).toBe("dormant");
    expect(updateItemMarker(base, at, selected, "star")).toBe(base);
    expect(getNode(updateItemMarker(base, at, selected, ""), at)?.props?.itemMarker).toBeUndefined();
  }
});
