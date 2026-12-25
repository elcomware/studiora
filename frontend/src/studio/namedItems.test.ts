import { expect, test } from "vitest";
import { choiceNames, getNode, spec, type Doc } from "./doc";
import { addItem, copyItem, firstTab, linkNameIssue, linkValueIssue, markedItem, markItem, moveItem, nameItem, openFirst, removeItem } from "./namedItems";

const at = "page:home/0";
const doc = () => ({ schema: 1, tokens: {}, pages: [{ id: "home", title: "Home", nodes: [spec("tabs")!.make({} as Doc)] }] }) as unknown as Doc;
const names = (d: Doc) => getNode(d, at)!.children!.map((tab) => tab.props?.text);

test("adds, names, moves and removes tabs", () => {
  let next = nameItem(addItem(doc(), at, "tab")!, at, 3, "Prices");
  expect(nameItem(next, at, 3, "  ")).toBe(next);
  next = moveItem(next, at, 3, 2);
  expect(names(next)).toEqual(["First tab", "Second tab", "Prices", "Third tab"]);
  expect(moveItem(next, at, 0, -1)).toBe(next);
  expect(moveItem(next, at, 3, 4)).toBe(next);
  expect(names(moveItem(next, at, 0, 3))).toEqual(["Second tab", "Prices", "Third tab", "First tab"]);
  expect(names(moveItem(next, at, 3, 0))).toEqual(["Third tab", "First tab", "Second tab", "Prices"]);
  const copied = copyItem(openFirst(next, at, 1), at, 1, "open")!;
  expect(names(copied)).toEqual(["First tab", "Second tab", "Second tab", "Prices", "Third tab"]);
  expect(getNode(copied, at)!.children!.map((tab) => tab.props?.open ?? "")).toEqual(["", "true", "", "", ""]);
  for (let i = 0; i < 5; i++) next = removeItem(next, at, 0);
  expect(names(next)).toEqual(["Third tab"]);
});

test("one tab opens first, and it is the first unless marked", () => {
  let next = openFirst(doc(), at, 2);
  expect(firstTab(getNode(next, at)!)).toBe(2);
  next = openFirst(next, at, 1);
  expect(getNode(next, at)!.children!.map((tab) => tab.props?.open ?? "")).toEqual(["", "true", ""]);
  expect(firstTab(getNode(openFirst(next, at, 0), at)!)).toBe(0);
});

test("a choice keeps two options, a name of its own and at most one picked", () => {
  const start = doc();
  const choice = spec("choice")!.make(start);
  start.pages![0].nodes = [choice];
  expect(spec("choice")!.make(start).props!.choiceName).toBe("choice-2");
  expect(removeItem(start, at, 0)).toBe(start);
  let next = markItem(start, at, "chosen", 1);
  expect(markedItem(getNode(next, at)!, "chosen")).toBe(1);
  next = markItem(next, at, "chosen", -1);
  expect(markedItem(getNode(next, at)!, "chosen")).toBe(-1);
  expect([...choiceNames(next)]).toEqual(["choice"]);
});

test("words for links are checked before they reach the design", () => {
  expect(["frequency", "how often", "2nd", "", "year"].map(linkNameIssue)).toEqual(["", "shape", "shape", "shape", "reserved"]);
  expect(["", "25", "12.50", "£25"].map(linkValueIssue)).toEqual(["", "", "", "shape"]);
});
