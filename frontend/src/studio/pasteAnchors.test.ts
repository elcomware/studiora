import simple from "../../../starters/designs/simple.json?raw";
import { expect, it } from "vitest";
import { anchorsIn, getNode, insert, insertAfter, type DNode, type Doc } from "./doc";

const section = (anchor: string): DNode => ({ type: "group", props: { anchor }, children: [{ type: "heading", props: { text: "Visit", anchor: `${anchor}-title` } }] });
const page = (): Doc => {
  const doc: Doc = JSON.parse(simple);
  doc.pages![0].nodes = [section("visit"), { type: "columns", children: [{ type: "column", children: [{ type: "paragraph", props: { text: "Hi" } }] }] }];
  return doc;
};

it("drops only the anchors a pasted copy would use twice", () => {
  const doc = page(), home = `page:${doc.pages![0].id}`, other = `page:${doc.pages![1].id}`;
  const copy = section("visit");
  copy.children!.push({ type: "paragraph", props: { text: "New", anchor: "new" } });
  const again = insert(doc, home, copy)!;
  expect(getNode(again.doc, again.path)?.props?.anchor).toBeUndefined();
  expect(getNode(again.doc, `${again.path}/1`)?.props?.anchor).toBe("new");
  expect(anchorsIn(again.doc, home)).toEqual(new Set(["visit", "visit-title", "new"]));
  const elsewhere = insert(doc, other, copy)!;
  expect(getNode(elsewhere.doc, elsewhere.path)?.props?.anchor).toBe("visit");
  expect(copy.props?.anchor).toBe("visit");
  expect(anchorsIn(doc, home, `${home}/0`)).toEqual(new Set(["visit-title"]));
});

it("pastes a section after the selected one, and out of a place that cannot hold it", () => {
  const doc = page(), home = `page:${doc.pages![0].id}`;
  expect(insertAfter(doc, `${home}/0`, section("next"))?.path).toBe(`${home}/1`);
  expect(insertAfter(doc, `${home}/0/0`, section("next"))?.path).toBe(`${home}/0/1`);
  expect(insertAfter(doc, `${home}/1/0`, { type: "paragraph", props: { text: "x" } })?.path).toBe(`${home}/2`);
  expect(insertAfter(doc, home, section("next"))).toBeNull();
});
