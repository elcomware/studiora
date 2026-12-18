import { describe, expect, it } from "vitest";
import { getNode, type Doc, type DNode } from "./doc";
import { applyListStyle, removeListStyle, saveListStyle } from "./listStyleEdit";

const at = "page:home/0";
const list = (props: NonNullable<DNode["props"]>, ...children: DNode[]): DNode => ({ type: "list", props, children });
const item = (text: string, children: DNode[] = [], extra: NonNullable<DNode["props"]> = {}): DNode => ({ type: "list-item", props: {text, ...extra}, children });
const doc = (...nodes:DNode[]):Doc => ({
  schema:13, revision:3, tokens:{colors:[{slug:"accent",name:"Accent",value:"#664488"}]},
  pages:[{id:"home",nodes}], parts:[],templates:[],menus:[],
} as unknown as Doc);

describe("reuse native list appearance", () => {
  it("saves levels and separates kinds without taking source text, item settings, or native ordinals", () => {
    const source = list({marker:"arrow",markerAlign:"optical",markerColor:"accent",anchor:"source"},
      item("Private source",[
        list({ordered:"true",numberStyle:"upper-roman",start:"6",reversed:"true"},item("Nested content")),
        list({marker:"check"},item("Another branch")),
      ],{itemMarker:"star"}));
    const initial=doc(source);
    const result=saveListStyle(initial,at,source,"  Note markers  ");
    expect(result).toMatchObject({ok:true,doc:{revision:3,schema:14,listStyles:[
      {id:"note-markers",name:"Note markers",levels:[{bullets:{marker:"arrow",align:"optical",color:"accent"}},
        {numbers:{numberStyle:"upper-roman"},bullets:{marker:"check"}}]},
    ]}});
    if (!result.ok) return;
    expect(result.doc.pages).toBe(initial.pages);
    expect(JSON.stringify(result.doc.listStyles)).not.toMatch(/Private source|Nested content|Another branch|start|anchor|itemMarker/);
    expect(saveListStyle(result.doc,at,source,"note markers")).toEqual({ok:false,reason:"duplicate"});
    expect(saveListStyle(initial,at,source,"a\u0007b")).toEqual({ok:false,reason:"name"});
  });

  it("applies one matching style without renumbering or touching links, other lists, or unmatched depths", () => {
    const one=list({marker:"arrow",markerColor:"accent"},item("source",[list({ordered:"true",numberStyle:"upper-roman"},item("source number"))]));
    const deep=list({marker:"square"},item("Keep very deep"));
    const original=list({marker:"square",markerScale:"large",anchor:"target",visitorSearch:"true"},
      item("Keep", [list({ordered:"true",start:"9",reversed:"true",numberStyle:"decimal"},item("Keep number",[deep]))],
        {rich:'<a href="#target">Keep</a>',visitorCategoryKey:"facts",visitorCategoryLabel:"Facts"}));
    const other=list({marker:"check"},item("Unrelated"));
    const initial = doc(one,original,other);
    const saved=saveListStyle(initial,at,one,"Notice");
    if (!saved.ok) throw Error("missing saved appearance");
    const dest="page:home/1";
    const applied=applyListStyle(saved.doc,dest,original,"notice");
    if (!applied.ok) throw Error("missing applied appearance");
    const target=getNode(applied.doc,dest)!;
    expect(target.props).toEqual({marker:"arrow",markerColor:"accent",anchor:"target",visitorSearch:"true"});
    expect(target.children?.[0].props).toEqual(original.children?.[0].props);
    expect(target.children?.[0].children?.[0].props).toEqual({ordered:"true",start:"9",reversed:"true",numberStyle:"upper-roman"});
    expect(target.children?.[0].children?.[0].children?.[0].children?.[0]).toBe(deep);
    expect(getNode(applied.doc,at)).toBe(one);
    expect(getNode(applied.doc,"page:home/2")).toBe(other);
    expect(applyListStyle(applied.doc,dest,target,"notice")).toEqual({ok:false,reason:"unchanged"});
    expect(original.props?.marker).toBe("square");
  });

  it("refuses stale selections, same-kind conflicts, lost colours, and mixed presentation atomically", () => {
    const source=list({marker:"arrow",markerColor:"accent"},item("source",[
      list({ordered:"true",numberStyle:"upper-roman"},item("A")),
      list({ordered:"true",numberStyle:"decimal"},item("B")),
    ]));
    expect(saveListStyle(doc(source),at,{...source},"Fresh")).toEqual({ok:false,reason:"stale"});
    expect(saveListStyle(doc(source),at,source,"Conflicting")).toEqual({ok:false,reason:"ambiguous"});
    const base=list({marker:"arrow",markerColor:"accent"},item("A",[list({ordered:"true",numberStyle:"upper-roman"},item("B"))]));
    const other=list({marker:"check"},item("Remain",[list({ordered:"true",listSteps:"circle",start:"9"},item("Step"))]));
    const baseDoc=doc(base,other);
    const saved=saveListStyle(baseDoc,at,base,"Nested");
    if (!saved.ok) throw Error("missing saved appearance");
    expect(applyListStyle(saved.doc,"page:home/1",other,"nested")).toEqual({ok:false,reason:"incompatible"});
    expect(getNode(saved.doc,"page:home/1")).toBe(other);
    expect(applyListStyle({...saved.doc,tokens:{...saved.doc.tokens,colors:[]}},at,base,"nested")).toEqual({ok:false,reason:"palette"});
    expect(applyListStyle(saved.doc,at,base,"missing")).toEqual({ok:false,reason:"missing"});
  });
});

it("removes a catalog entry without changing lists already styled from it", () => {
  const source=list({marker:"arrow"},item("Source")), target=list({marker:"check"},item("Keep published work"));
  const first=saveListStyle(doc(source,target),at,source,"Notice");
  if (!first.ok) throw Error("style was not saved");
  const applied=applyListStyle(first.doc,"page:home/1",target,"notice");
  if (!applied.ok) throw Error("style was not applied");
  const entry=applied.doc.listStyles![0];
  expect(removeListStyle(applied.doc,{...entry})).toEqual({ok:false,reason:"stale"});
  const removed=removeListStyle(applied.doc,entry);
  if (!removed.ok) throw Error("style not removed");
  expect(removed.doc.listStyles).toEqual([]);
  expect(removed.doc.schema).toBe(14);
  expect(removed.doc.pages).toBe(applied.doc.pages);
  expect(getNode(removed.doc,"page:home/1")?.props?.marker).toBe("arrow");
});
