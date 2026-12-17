import starter from "../../../starters/designs/simple.json?raw";
import { expect, it } from "vitest";
import { duplicate, getNode, insert, move, type DNode, type Doc } from "./doc";

const list: DNode = {
  type:"list",props:{anchor:"guides",ordered:"true",reversed:"true",start:"9",visitorSearch:"true",visitorCategories:"true",visitorBatch:"3"},
  children:[{type:"list-item",props:{text:"Retain me",visitorCategoryKey:"events",visitorCategoryLabel:"Événements"}}],
};

for (const root of ["list", "group", "columns"]) {
  it(`copies ${root} without aliasing the original list's shareable controls`, () => {
    const node: DNode = root === "list" ? list : root === "group" ? {type:"group",children:[list]} : {
      type:"columns",children:[{type:"column",children:[list]},{type:"column",children:[{type:"paragraph",props:{text:"Retain the peer"}}]}],
    };
    const offset = root === "list" ? "" : root === "group" ? "/0" : "/0/0";
    const source = insert(JSON.parse(starter) as Doc, "page:home", node)!;
    const copy = duplicate(source.doc,source.path)!;
    const newList = getNode(copy.doc, copy.path+offset)!;
    expect(newList.props).toEqual({ordered:"true",reversed:"true",start:"9"});
    expect(newList.children).toEqual(list.children);
    expect(getNode(copy.doc,source.path+offset)).toEqual(list);
  });
}
it("retains the original anchor and options when relocating the same native list", () => {
  const source = insert(JSON.parse(starter) as Doc,"page:home",list)!;
  const moved = move(source.doc,source.path,-1);
  expect(moved.path).not.toBe(source.path);
  expect(getNode(moved.doc,moved.path)).toEqual(list);
});
