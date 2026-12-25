import simple from "../../../starters/designs/simple.json?raw";
import { expect, it } from "vitest";
import { getNode, remove, type Doc } from "./doc";
import { editSlide, moveSlide, slideSummaries } from "./slidesAuthoring";

const show = "page:home/0";
function fixture(): Doc {
  const doc: Doc = JSON.parse(simple);
  doc.pages![0].nodes = [{ type: "slideshow", children: [
    { type: "slide", children: [{ type: "heading", props: { text: "Our beginnings", anchor: "origin" } }] },
    { type: "slide", children: [{ type: "image", props: { src: "asset:founder", alt: "Founder on site" } }] },
  ] }];
  return doc;
}

it("offers authored text and image as slide names; content goes only into the chosen slide", () => {
  const input = fixture();
  const owner = getNode(input, show)!;
  expect(slideSummaries(owner)).toEqual(["Our beginnings", "Founder on site"]);
  const added = editSlide(input, show, owner, 1, "text")!;
  expect(added.path).toBe(show + "/1/1");
  expect(getNode(added.doc, show + "/0/0")?.props?.text).toBe("Our beginnings");
  expect(getNode(added.doc, show + "/1/0")?.props?.src).toBe("asset:founder");
  expect(getNode(added.doc, added.path)?.type).toBe("paragraph");
  expect(editSlide(added.doc, show, owner, 1, "up")).toBeNull();
  expect(moveSlide(added.doc, show, owner, 1, 0)).toBeNull();
  const moved = moveSlide(input, show, owner, 1, 0)!;
  expect(slideSummaries(getNode(moved, show)!)).toEqual(["Founder on site", "Our beginnings"]);
  expect(moveSlide(input, show, owner, 1, 2)).toBeNull();
});

it("starts a new slide with its neighbour's height, padding and alignment, not its background", () => {
  const doc = fixture();
  doc.pages![0].nodes![0].children![1].props = { minHeight: "20rem", "minHeight@mobile": "12rem", textAlign: "left", paddingX: "2rem", background: "accent" };
  const added = editSlide(doc, show, getNode(doc, show)!, 1, "add")!;
  expect(getNode(added.doc, added.path)?.props).toEqual({ minHeight: "20rem", "minHeight@mobile": "12rem", textAlign: "left", paddingX: "2rem" });
  const plain = editSlide(doc, show, getNode(doc, show)!, 0, "add")!;
  expect(getNode(plain.doc, plain.path)?.props).toEqual({ minHeight: "50vh" });
});

it("adds, duplicates, reorders and removes slides while keeping one slide and preserving authored media", () => {
  let doc = fixture();
  const edit = (index: number, action: Parameters<typeof editSlide>[4]) => {
    const result = editSlide(doc, show, getNode(doc, show)!, index, action);
    if (result) doc = result.doc;
    return result;
  };
  expect(edit(-1, "add")?.path).toBe(show + "/2");
  expect(getNode(doc, show + "/2")?.children).toBeUndefined();
  expect(edit(0, "duplicate")?.path).toBe(show + "/1");
  expect(getNode(doc, show + "/1/0")?.props?.anchor).toBeUndefined();
  expect(getNode(doc, show + "/0/0")?.props?.anchor).toBe("origin");
  expect(edit(2, "up")?.path).toBe(show + "/1");
  expect(getNode(doc, show + "/1/0")?.props?.src).toBe("asset:founder");
  expect(edit(0, "up")).toBeNull();
  expect(edit(3, "down")).toBeNull();
  expect(edit(3, "remove")?.path).toBe(show + "/2");
  expect(edit(2, "remove")?.path).toBe(show + "/1");
  expect(edit(0, "remove")?.path).toBe(show + "/0");
  expect(edit(0, "remove")).toBeNull();
  expect(remove(doc, show + "/0")).toBe(doc);
  expect(getNode(doc, show)?.children).toHaveLength(1);
  expect(getNode(doc, show + "/0/0")?.props?.src).toBe("asset:founder");
});
