import { expect, test } from "vitest";
import { getNode, type Doc } from "./doc";
import { pasteLook, pasteLookLatest } from "./pasteLook";

const doc = (props: Record<string, string>, type = "button") => ({ pages: [{ id: "p", nodes: [{ type, props }] }] }) as unknown as Doc;

test("replaces the look and keeps words, links, size and visibility", () => {
  const before = doc({ text: "Mine", url: "#", background: "red", boxWidth: "10rem", "hidden@mobile": "true" });
  const after = pasteLook(before, "page:p/0", { type: "button", props: {
    text: "Theirs", url: "/x", style: "text", labelIcon: "arrow-right", color: "accent", "fontSize@desktop": "2rem", boxWidth: "3rem" } });
  expect(getNode(after, "page:p/0")!.props).toEqual({
    text: "Mine", url: "#", boxWidth: "10rem", "hidden@mobile": "true",
    style: "text", labelIcon: "arrow-right", color: "accent", "fontSize@desktop": "2rem" });
});

test("skips what another kind of element cannot have", () => {
  const after = pasteLook(doc({ text: "Mine" }, "paragraph"), "page:p/0", { type: "group", props: { layout: "row", background: "red", backgroundImage: "x", color: "accent", style: "text" } });
  expect(getNode(after, "page:p/0")!.props).toEqual({ text: "Mine", background: "red", color: "accent" });
});

test("pastes into a design a save has just replaced, but not into another element", () => {
  const shown = doc({ text: "Mine" });
  const from = { type: "button", props: { style: "text" } };
  const saved = { ...structuredClone(shown), revision: 2 } as Doc;
  const after = pasteLookLatest(saved, shown, "page:p/0", from)!;
  expect(after.revision).toBe(2);
  expect(getNode(after, "page:p/0")!.props).toEqual({ text: "Mine", style: "text" });
  expect(pasteLookLatest(doc({ text: "Other" }), shown, "page:p/0", from)).toBeNull();
});
