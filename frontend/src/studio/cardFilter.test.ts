import { expect, test } from "vitest";
import { acceptsFilterLabels, canFilterCards, elementWords, filterGroupOf, filterLabels, setCardFilter, setFilterLabels, usedFilterLabels } from "./cardFilter";
import { getNode, type DNode, type Doc } from "./doc";

const card = (text: string, labels = ""): DNode => ({ type: "group", props: labels ? { filterLabels: labels } : {}, children: [{ type: "image" }, { type: "heading", props: { text } }] });
const doc = (): Doc => ({ schema: 1, tokens: {}, pages: [{ id: "home", title: "Home", nodes: [
  { type: "group", props: { filterCards: "true", filterAll: "Everything" }, children: [card("Tour", "Guides, Events"), card("Choir", "Events"), card("Notes")] },
] }] }) as unknown as Doc;

test("reads labels as a list and refuses what a project cannot hold", () => {
  expect(filterLabels(" Guides, Events ,,Guides")).toEqual(["Guides", "Events"]);
  expect(acceptsFilterLabels("a,b,c,d,e,f,g,h")).toBe(true);
  expect(acceptsFilterLabels("a,b,c,d,e,f,g,h,i")).toBe(false);
  expect(acceptsFilterLabels("x".repeat(41))).toBe(false);
});

test("labels elements of the group visitors filter", () => {
  const before = doc();
  const group = filterGroupOf(before, "page:home/0/2")!;
  expect(usedFilterLabels(group)).toEqual(["Guides", "Events"]);
  expect(elementWords(group.children![1])).toBe("Choir");
  const after = setFilterLabels(before, "page:home/0/2", "News ,  Guides");
  expect(getNode(after, "page:home/0/2")?.props?.filterLabels).toBe("News, Guides");
  expect(setFilterLabels(before, "page:home/0/2", "x".repeat(41))).toBe(before);
  const off = getNode(setCardFilter(after, "page:home/0", false), "page:home/0")!;
  expect(off.props?.filterCards ?? "").toBe("");
  expect(off.props?.filterAll ?? "").toBe("");
  // Labels stay, so turning the filter on again loses nothing.
  expect(usedFilterLabels(off)).toEqual(["Guides", "Events", "News"]);
});

test("offers the filter only where elements can come and go", () => {
  expect(canFilterCards({ type: "group", props: { layout: "adaptive-grid" } })).toBe(true);
  expect(canFilterCards({ type: "group", props: { layout: "grid", gridColumns: "2" } })).toBe(false);
  expect(canFilterCards({ type: "group", props: { faqMode: "single" } })).toBe(false);
  expect(canFilterCards({ type: "columns" })).toBe(false);
});
