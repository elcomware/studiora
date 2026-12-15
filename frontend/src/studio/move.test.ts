import blank from "../../../starters/designs/blank.json?raw";
import { expect, it } from "vitest";
import { getNode, moveTo, type Doc } from "./doc";
const base = () => JSON.parse(blank) as Doc;
const paragraph = (text: string) => ({ type: "paragraph", props: { text } });
const group = (children: ReturnType<typeof paragraph>[] = []) => ({ type: "group", children });

it("moves a source into a later nested destination without losing it to index shifts", () => {
  const doc = base();
  doc.pages![0].nodes = [paragraph("one"), group([paragraph("two")]), paragraph("three")];
  const moved = moveTo(doc, "page:home/0", "page:home/1", "inside")!;
  expect(moved.path).toBe("page:home/0/1");
  expect(getNode(moved.doc, moved.path)).toEqual(paragraph("one"));
  expect(getNode(moved.doc, "page:home/1")).toEqual(paragraph("three"));
  expect(getNode(doc, "page:home/0")).toEqual(paragraph("one"));
});
it("resolves before and after positions on either side without accidental no-op", () => {
  const doc = base();
  doc.pages![0].nodes = [paragraph("one"), paragraph("two"), paragraph("three")];
  expect(moveTo(doc, "page:home/0", "page:home/1", "before")).toBeNull();
  expect(moveTo(doc, "page:home/0", "page:home/1", "after")?.doc.pages![0].nodes)
    .toEqual([paragraph("two"), paragraph("one"), paragraph("three")]);
  expect(moveTo(doc, "page:home/2", "page:home/0", "before")?.path).toBe("page:home/0");
});
it("rejects scope crossing, missing paths, cycles, and invalid containers", () => {
  const doc = base();
  doc.pages![0].nodes = [{ type: "group", children: [group()] }, paragraph("two"), { type: "columns", children: [{ type: "column" }] }];
  for (const [from, to] of [["page:home/0", "page:home/0/0"], ["page:home/1", "page:home/9"], ["page:home/1", "part:header"], ["page:home/1", "page:home/2"], ["page:home/0", "page:home/"]])
    expect(moveTo(doc, from, to, "inside")).toBeNull();
});
it("does not remove the last slide or introduce nested post lists", () => {
  const doc = base();
  doc.pages![0].nodes = [{ type: "slideshow", children: [{ type: "slide" }] }, { type: "slideshow", children: [{ type: "slide" }] }];
  expect(moveTo(doc, "page:home/0/0", "page:home/1", "inside")).toBeNull();
  doc.templates![0].nodes = [{ type: "post-list" }, { type: "post-list" }];
  const root = "template:" + doc.templates![0].id;
  expect(moveTo(doc, root + "/0", root + "/1", "inside")).toBeNull();
});
