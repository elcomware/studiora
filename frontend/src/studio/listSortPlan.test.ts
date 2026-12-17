import { describe, expect, it } from "vitest";
import type { DNode } from "./doc";
import { planListSort } from "./listSortPlan";

const item = (text: string, props: Record<string,string> = {}, children: DNode[] = []): DNode =>
  ({type:"list-item",props:{text,...props},children});
const list = (children: DNode[], props: Record<string,string> = {}): DNode =>
  ({type:"list",props,children});
describe("native list A–Z plan",()=>{
  it("moves direct nodes whole, keeping each link, status, nested list and native numbering preferences",()=>{
    const nested=list([item("Zebra"),item("Aardvark")],{anchor:"nested"});
    const zebra=item("Zebra",{rich:'<a href="/zebra">Zebra</a>',anchor:"zebra",itemMarker:"star"},[nested]);
    const apricot=item("Apricot",{featureState:"included"});
    const source=list([zebra,apricot],{ordered:"true",start:"9",reversed:"true",numberStyle:"upper-roman",listSteps:"circle",anchor:"top"});
    const sorted=planListSort(source,"en");
    expect(sorted.ok).toBe(true);
    if (!sorted.ok) return;
    expect(sorted.node.children?.[0]).toBe(apricot);
    expect(sorted.node.children?.[1]).toBe(zebra);
    expect(sorted.node.children?.[1]?.children?.[0]).toBe(nested);
    expect(sorted.node.props).toBe(source.props);
    expect(sorted.originalAtNewIndex).toEqual([1,0]);
    expect(source.children).toEqual([zebra,apricot]);
  });
  it("uses authored language, natural digit order, stable accent/case ties and moves blanks last",()=>{
    const elements=["Åke","Zed","Alfa","Guide 10","Guide 2","École","ecole"," "].map(x=>item(x));
    const name=(x:DNode)=>x.props?.text;
    const sv=planListSort(list(elements),"sv");
    const fr=planListSort(list(elements),"fr");
    expect(sv.ok&&sv.node.children?.map(name)).toEqual(["Alfa","École","ecole","Guide 2","Guide 10","Zed","Åke"," "]);
    expect(fr.ok&&fr.node.children?.map(name)).toEqual(["Åke","Alfa","École","ecole","Guide 2","Guide 10","Zed"," "]);
    expect(planListSort(list([item("Zed"),item("Åke")]),"invalid_!")).toMatchObject({ok:true,originalAtNewIndex:[1,0]});
  });
  it("does not replace unchanged nodes or leave duplicate labels ambiguous",()=>{
    const a=item("École",{anchor:"one"}), b=item("ecole",{anchor:"two"});
    const source=list([a,b,item("Zed")]);
    const sorted=planListSort(source,"fr");
    expect(sorted.ok&&sorted.node).toBe(source);
    expect(sorted.ok&&sorted.originalAtNewIndex).toEqual([0,1,2]);
  });
  it("refuses non-lists, mixed children, demo placeholders and rich-only text without guessing",()=>{
    expect(planListSort({type:"paragraph",props:{text:"a"}},"en")).toEqual({ok:false,reason:"not-list"});
    expect(planListSort(list([{type:"paragraph"}]),"en")).toEqual({ok:false,reason:"not-list"});
    expect(planListSort(list([item("Placeholder",{sectionSample:"true"}),item("Real")]),"en")).toEqual({ok:false,reason:"sample"});
    expect(planListSort(list([item("",{rich:"<em>Old project copy</em>"}),item("Real")]),"en")).toEqual({ok:false,reason:"missing-label"});
  });
});
