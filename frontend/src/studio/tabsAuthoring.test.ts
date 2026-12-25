import { expect, test } from "vitest";
import { getNode, spec, type Doc } from "./doc";
import { addTab, firstTab, moveTab, nameTab, openFirst, removeTab } from "./tabsAuthoring";

const at = "page:home/0";
const doc = () => ({ schema: 1, tokens: {}, pages: [{ id: "home", title: "Home", nodes: [spec("tabs")!.make({} as Doc)] }] }) as unknown as Doc;
const names = (d: Doc) => getNode(d, at)!.children!.map((tab) => tab.props?.text);

test("adds, names, moves and removes tabs", () => {
  let next = nameTab(addTab(doc(), at)!, at, 3, "Prices");
  expect(nameTab(next, at, 3, "  ")).toBe(next);
  next = moveTab(next, at, 3, -1);
  expect(names(next)).toEqual(["First tab", "Second tab", "Prices", "Third tab"]);
  expect(moveTab(next, at, 0, -1)).toBe(next);
  expect(moveTab(next, at, 3, 1)).toBe(next);
  for (let i = 0; i < 5; i++) next = removeTab(next, at, 0);
  expect(names(next)).toEqual(["Third tab"]);
});

test("one tab opens first, and it is the first unless marked", () => {
  let next = openFirst(doc(), at, 2);
  expect(firstTab(getNode(next, at)!)).toBe(2);
  next = openFirst(next, at, 1);
  expect(getNode(next, at)!.children!.map((tab) => tab.props?.open ?? "")).toEqual(["", "true", ""]);
  expect(firstTab(getNode(openFirst(next, at, 0), at)!)).toBe(0);
});
