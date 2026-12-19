import simple from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { getNode, type DNode, type Doc } from "./doc";
import { insertSectionAtGap, sectionGapAfter } from "./sectionGap";

function fixture() {
  const doc = JSON.parse(simple) as Doc;
  const page = doc.pages![0];
  const root = "page:" + page.id;
  const section = (anchor: string): DNode => ({ type: "group", props: { tag: "section", anchor } });
  page.nodes = [
    { type: "paragraph" }, section("before"), section("after"), { type: "paragraph" },
    { type: "group", props: { tag: "section" }, children: [section("nested-a"), section("nested-b")] },
  ];
  return { doc, page, root, section };
}

describe("an exact gap between authored sections", () => {
  it("inserts one editable section between the two selected siblings without touching anything else", () => {
    const {doc, page, root, section} = fixture();
    const gap = sectionGapAfter(doc, root + "/1")!;
    expect(gap.before).toBe(page.nodes![1]);
    expect(gap.after).toBe(page.nodes![2]);
    const original = JSON.stringify(doc);
    const result = insertSectionAtGap(doc, gap, section("inserted"))!;
    expect(result.path).toBe(root + "/2");
    expect(getNode(result.doc, result.path)?.props?.anchor).toBe("inserted");
    expect(result.doc.pages![0].nodes!.filter((_, i) => i !== 2)).toEqual(page.nodes);
    expect(result.doc.pages![1]).toEqual(doc.pages![1]);
    expect(JSON.stringify(doc)).toBe(original);
  });

  it("does not offer attachment to roots, malformed paths, nested sections, or a non-section neighbor", () => {
    const {doc, root} = fixture();
    for(const p of [root, root + "/01", root + "/0", root + "/2", root + "/4", root + "/4/0", "part:header/1"])
      expect(sectionGapAfter(doc, p)).toBeUndefined();
  });

  it("allows a save receipt but refuses a moved, edited or unsupported gap without falling back", () => {
    const {doc, page, root, section} = fixture();
    const gap = sectionGapAfter(doc, root + "/1")!;
    const output = section("inserted");
    const ack = {...doc, revision: doc.revision + 1};
    expect(insertSectionAtGap(ack, gap, output)?.doc.revision).toBe(ack.revision);
    expect(insertSectionAtGap(doc, gap, {type:"paragraph"})).toBeNull();
    const moved = {...doc, pages: [{...page, nodes: [page.nodes![0], page.nodes![1], section("moved-between"), ...page.nodes!.slice(2)]}]};
    const edited = {...doc, pages: [{...page, nodes: [page.nodes![0], {...page.nodes![1]}, ...page.nodes!.slice(2)]}]};
    expect(insertSectionAtGap(moved, gap, output)).toBeNull();
    expect(insertSectionAtGap(edited, gap, output)).toBeNull();
    expect(insertSectionAtGap({...doc, pages: []}, gap, output)).toBeNull();
  });
});
