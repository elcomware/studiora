import { expect, test } from "vitest";
import { getNode, type DNode, type Doc } from "./doc";
import { canOpenPhotos, choosePhotoViewer, filterLabelsNear, setFilterButton } from "./photoViewer";

const card = (label: string): DNode => ({ type: "group", props: { filterLabels: label }, children: [{ type: "image" }] });
const gallery = (...labels: string[]): DNode => ({ type: "group", props: { filterCards: "true" }, children: labels.map(card) });
const doc = (): Doc => ({ schema: 1, tokens: {}, pages: [{ id: "home", nodes: [
  { type: "group", children: [{ type: "group", children: [{ type: "button", props: { text: "Water", url: "#water" } }] }, gallery("Water", "People")] },
  { type: "button", props: { text: "Far" } },
  gallery("Other"),
] }] }) as unknown as Doc;
const at = "page:home/0/1";

test("chooses a look and leaves nothing of it behind", () => {
  const on = choosePhotoViewer(doc(), at, "wide");
  expect(getNode(on, at)!.props).toMatchObject({ filterCards: "true", photoViewer: "wide" });
  const dressed = { ...getNode(on, at)!.props, viewerSign: "true", viewerOriginal: "true", viewerMat: "ink" };
  getNode(on, at)!.props = dressed;
  expect(getNode(choosePhotoViewer(on, at, ""), at)!.props).toEqual({ filterCards: "true" });
  expect(canOpenPhotos(getNode(doc(), at)!)).toBe(true);
  expect(canOpenPhotos({ type: "group", children: [{ type: "paragraph" }] })).toBe(false);
  expect(choosePhotoViewer(doc(), "page:home/1", "wide")).toEqual(doc());
});

test("a button works for the nearest filtered group, and never two", () => {
  expect(filterLabelsNear(doc(), "page:home/0/0/0")).toEqual(["Water", "People"]);
  expect(filterLabelsNear(doc(), "page:home/1")).toBeUndefined();
});

test("a filter button is no longer a link", () => {
  const next = setFilterButton(doc(), "page:home/0/0/0", "Water");
  expect(getNode(next, "page:home/0/0/0")!.props).toEqual({ text: "Water", filterShow: "Water" });
  expect(getNode(setFilterButton(next, "page:home/0/0/0", ""), "page:home/0/0/0")!.props).toEqual({ text: "Water" });
});
