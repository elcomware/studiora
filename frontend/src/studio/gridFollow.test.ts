import { describe, expect, it } from "vitest";
import { type DNode, type Doc } from "./doc";
import { gridFollowControl, updateGridFollow } from "./gridFollow";
import { convertGrid } from "./gridModel";
import { makeGrid } from "./gridShape";

const path = "page:home/0/0/0";
function document(): Doc {
  const parent = makeGrid({ columns: 3, rows: 1 })!;
  parent.children![0].props!.gridColumnSpan = "2";
  parent.children![0].children = [makeGrid({ columns: 2, rows: 1 })!];
  return { schema: 3, revision: 8, tokens: {}, pages: [{ id: "home", nodes: [parent] }] } as Doc;
}
function parent(doc: Doc): DNode { return doc.pages![0].nodes![0]; }
function nested(doc: Doc): DNode { return parent(doc).children![0].children![0]; }

describe("nested grid desktop follow", () => {
  it("shows an unchecked option for the one direct grid filling two parent tracks", () => {
    const doc = document();
    nested(doc).props!["paddingX@mobile"] = "6px";
    expect(gridFollowControl(doc,path)).toBe("eligible");
    expect(gridFollowControl(doc,"page:home/0")).toBe("hidden");
    expect(gridFollowControl(doc,"page:home/0/0/0/0")).toBe("hidden");
    const next = updateGridFollow(doc,path,nested(doc),true);
    expect(nested(next).props!.gridFollowParentColumns).toBe("true");
    expect(nested(doc).props!.gridFollowParentColumns).toBeUndefined();
    expect(updateGridFollow(next,path,nested(next),true)).toBe(next);
    expect(updateGridFollow(next,path,nested(doc),false)).toBe(next);
    expect(nested(updateGridFollow(next,path,nested(next),false)).props!.gridFollowParentColumns).toBeUndefined();
  });

  it("keeps saved intent dormant and removable if the parent changes, never enabling it by mistake", () => {
    const doc = document();
    const next = updateGridFollow(doc,path,nested(doc),true);
    parent(next).children![0].props!.gap = "15px";
    expect(gridFollowControl(next,path)).toBe("dormant");
    expect(updateGridFollow(next,path,nested(next),true)).toBe(next);
    expect(nested(updateGridFollow(next,path,nested(next),false)).props!.gridFollowParentColumns).toBeUndefined();
    delete parent(next).children![0].props!.gap;
    expect(gridFollowControl(next,path)).toBe("eligible");
    expect(convertGrid(nested(next),"row")?.props!.gridFollowParentColumns).toBeUndefined();
  });

  it("does not use a row-only span, styled wrapper, extra sibling or mismatched template", () => {
    for (const change of [
      (d:Doc)=>delete parent(d).children![0].props!.gridColumnSpan,
      (d:Doc)=>parent(d).children![0].props!.tag = "aside",
      (d:Doc)=>parent(d).children![0].children!.push({type:"paragraph",props:{text:"Do not move"}}),
      (d:Doc)=>nested(d).props!.gridColumns = "3",
      (d:Doc)=>nested(d).props!["boxWidth@desktop"] = "60%",
      (d:Doc)=>parent(d).children![1].props!.anchor = "retained-anchor",
      (d:Doc)=>nested(d).children![1] = {type:"paragraph",props:{text:"Keep"}},
    ]) {
      const doc=document();
      change(doc);
      expect(gridFollowControl(doc,path)).toBe("unavailable");
      expect(updateGridFollow(doc,path,nested(doc),true)).toBe(doc);
    }
  });
});
