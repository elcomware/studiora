import { expect, it } from "vitest";
import starter from "../../../starters/designs/simple.json?raw";
import { tokenUses } from "./tokenUses";
import { getNode, type DNode, type Doc } from "./doc";
import { attachDividerStyle, createDividerStyle, detachDividerStyle, dividerStyleUses, editDividerStyle } from "./sharedDividerEdit";

const first = "page:home/0", second = "page:home/1";
function line(anchor: string, more: Record<string,string> = {}): DNode {
  return {type:"separator", props:{dividerKind:"line",dividerStyle:"dashed",borderWidth:"3px",anchor,
    dividerTopic:"true",boxWidth:"35%",dividerFixedColor:"#2c3c76", ...more}};
}
function fixture(): Doc {
  const d = JSON.parse(starter) as Doc;
  d.pages![0].nodes = [line("first"),line("second",{boxWidth:"70%",dividerTopic:""})];
  return d;
}

it("creates, links, updates and detaches one style without affecting placement and topic semantics",()=>{
  const original=fixture(), selected=getNode(original,first)!;
  const created=createDividerStyle(original,first,selected,"rule-1"," Editorial rule ");
  expect(created?.schema).toBe(19);
  expect(created?.dividerStyles?.[0].name).toBe("Editorial rule");
  const profile=created!.dividerStyles![0];
  expect(dividerStyleUses(created!,profile.id)).toHaveLength(1);
  const link=attachDividerStyle(created!,second,getNode(created!,second)!,profile);
  expect(dividerStyleUses(link!,profile.id)).toHaveLength(2);
  const revised={...profile,style:"double",thickness:"8px",token:"accent",fixedColor:undefined};
  const applied=editDividerStyle(link!,profile,dividerStyleUses(link!,profile.id),revised);
  expect(applied?.dividerStyles?.[0]).toEqual(revised);
  expect(getNode(applied!,first)?.props).toMatchObject({anchor:"first",boxWidth:"35%",dividerTopic:"true",dividerStyle:"double",borderWidth:"8px",color:"accent"});
  expect(getNode(applied!,second)?.props).toMatchObject({anchor:"second",boxWidth:"70%",dividerTopic:"",dividerStyle:"double"});
  expect(getNode(applied!,first)?.props?.dividerFixedColor).toBeUndefined();
  const detached=detachDividerStyle(applied!,second,getNode(applied!,second)!);
  expect(dividerStyleUses(detached!,profile.id)).toHaveLength(1);
  expect(getNode(detached!,second)?.props).toMatchObject({borderWidth:"8px",color:"accent"});
  expect(getNode(detached!,second)?.props?.dividerStyleRef).toBeUndefined();
  expect(original.dividerStyles).toBeUndefined();
  expect(getNode(original,first)?.props).toMatchObject({dividerStyle:"dashed",dividerFixedColor:"#2c3c76"});
});

it("refuses stale equal-count changes, conflicting overrides, duplicate names and missing tokens",()=>{
  const original=fixture();
  const created=createDividerStyle(original,first,getNode(original,first)!,"one","Editorial rule")!;
  const profile=created.dividerStyles![0];
  expect(createDividerStyle(created,second,getNode(created,second)!,"two","editorial rule")).toBeNull();
  const old=dividerStyleUses(created,profile.id);
  const replaced={...created,pages:created.pages!.map((p,i)=>i===0?{...p,nodes:[line("replaced", {dividerStyleRef:profile.id}),p.nodes![1]]}:p)};
  expect(editDividerStyle(replaced,profile,old,{...profile,style:"fade"})).toBeNull();
  expect(editDividerStyle(created,profile,old,{...profile,token:"missing",fixedColor:undefined})).toBeNull();
  const outside=fixture();
  outside.pages![0].nodes![0]=line("first",{"borderWidth@mobile":"7px"});
  expect(createDividerStyle(outside,first,getNode(outside,first)!,"one","Rule")).toBeNull();
});

it("treats a palette token referenced by an unused shared divider style as in use", () => {
  const d=fixture();
  const previous=tokenUses(d,"colors","accent");
  d.dividerStyles=[{id:"unused-style",name:"Unused style",style:"fade",token:"accent"}];
  expect(tokenUses(d,"colors","accent")).toBe(previous+1);
});
