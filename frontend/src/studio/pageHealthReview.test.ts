import { expect, it } from "vitest";
import simple from "../../../starters/designs/simple.json?raw";
import { type DNode, type Doc, getNode } from "./doc";
import { inspectWrapper, reviewedWrapperChange } from "./pageHealthReview";

const copy: DNode = { type: "paragraph", props: { text: "The authored words", anchor: "retained" } };
const before: DNode = { type: "paragraph", props: { text: "Earlier" } };
const after: DNode = { type: "paragraph", props: { text: "Later" } };
const root = "page:home/1";

function fixture(wrapper: DNode = { type: "group", children: [copy] }): Doc {
  const doc = JSON.parse(simple) as Doc;
  doc.pages!.find(page => page.id === "home")!.nodes = [before, wrapper, after];
  return doc;
}

it("previews one plain wrapper removal without writing or losing adjacent blocks", () => {
  const doc = fixture();
  const snapshot = JSON.stringify(doc);
  const review = inspectWrapper(doc, root)!;
  expect(review?.caution).toBe("may-reflow");
  expect(review.draft.revision).toBe(doc.revision);
  expect(getNode(review.draft, root)).toBe(copy);
  expect(getNode(review.draft, "page:home/0")).toBe(before);
  expect(getNode(review.draft, "page:home/2")).toBe(after);
  expect(JSON.stringify(doc)).toBe(snapshot);
  expect(reviewedWrapperChange(doc, review)?.doc).toEqual(review.draft);
});

it("rejects styled, named, structural and non-single-child wrappers", () => {
  for (const props of [
    { layout: "row" }, { tag: "section" }, { anchor: "keep" }, { label: "Named" },
    { padding: "1rem" }, { gridCell: "true" }, { sectionCategory: "intro" },
  ]) {
    expect(inspectWrapper(fixture({ type: "group", props, children: [copy] }), root)).toBeNull();
  }
  for (const children of [[], [copy, after], [{ type: "group", children: [copy] } as DNode], [
    { type: "paragraph", props: { text: "Custom", advancedCss: "color: red" } } as DNode,
  ]]) {
    expect(inspectWrapper(fixture({ type: "group", children }), root)).toBeNull();
  }
});

it("does not review a nested wrapper, other scope, or a site with authored CSS or JS", () => {
  const doc = fixture({ type: "group", children: [{ type: "group", children: [copy] }] });
  expect(inspectWrapper(doc, root + "/0")).toBeNull();
  expect(inspectWrapper(doc, "template:home/1")).toBeNull();
  for (const site of [{ customCss: ".group { padding: 2rem }" }, { customJs: "/* authored */" }]) {
    expect(inspectWrapper({ ...fixture(), site }, root)).toBeNull();
  }
});

it("requires the reviewed snapshot to still be current before Apply", () => {
  const doc = fixture(), review = inspectWrapper(doc, root)!;
  expect(review).not.toBeNull();
  expect(reviewedWrapperChange({ ...doc }, review)).toBeNull();
  expect(reviewedWrapperChange(fixture(), review)).toBeNull();
  expect(reviewedWrapperChange({ ...doc, revision: doc.revision + 1 }, review)).toBeNull();
});
