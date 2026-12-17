import {expect,it} from "vitest";
import {getNode, updateNode, type DNode, type Doc} from "./doc";
import {hasListItemDetails, listItemDetails} from "./listItemDetails";
import {applyListItemDetails} from "./listItemDetailsEdit";
import {allowsInlineList} from "./listLayout";
import {planListSort} from "./listSortPlan";
import {planListTypeChange} from "./listTypePlan";
import {changeListLevel,nudgeListItem} from "./listEditing";

const plain=(text:string):DNode=>({type:"list-item",props:{text}});
const target:DNode={ ...plain("Zebra guide"),props:{text:"Zebra guide",rich:'<a href="#guide">Zebra guide</a>'},children:[{type:"list",children:[plain("Nested")]}] };
const peer=plain("Apple guide");
const list:DNode={type:"list",props:{ordered:"true",start:"4",reversed:"true"},children:[target,peer]};
const source={pages:[{id:"home",nodes:[list]}]} as unknown as Doc;
const path="page:home/0/0";
const details={...listItemDetails(target),richItemSummary:"Article introduction",richItemImage:"assets/campus.png",richItemAlt:"Campus map"};

it("applies only requested details to the live original item and rejects a stale or noncanonical path",()=>{
  const next=applyListItemDetails(source,path,target,details)!;
  const result=getNode(next,path)!;
  expect(result.props).toMatchObject({text:"Zebra guide",rich:target.props!.rich,...Object.fromEntries(Object.entries(details).filter(([,v])=>v))});
  expect(result.children).toBe(target.children);
  expect(getNode(next,"page:home/0/1")).toBe(peer);
  expect(getNode(next,"page:home/0")!.props).toBe(list.props);
  expect(getNode(source,path)).toBe(target);
  expect(applyListItemDetails(next,path,target,details)).toBeNull();
  expect(applyListItemDetails(source,"page:home/0/00",target,details)).toBeNull();
  expect(applyListItemDetails(next,path,result,details)).toBe(next);
  const disjoint=updateNode(source,"page:home/0/1",n=>({...n,props:{text:"Other update"}}));
  expect(getNode(applyListItemDetails(disjoint,path,target,details)!,"page:home/0/1")?.props?.text).toBe("Other update");
  const cleared=applyListItemDetails(next,path,result,listItemDetails(target))!;
  expect(getNode(cleared,path)).toEqual(target);
});

it("retains exact details when sorting, moving, changing list kind or nesting",()=>{
  const d=applyListItemDetails(source,path,target,details)!;
  const item=getNode(d,path)!;
  const before=getNode(d,"page:home/0")!;
  const sort=planListSort(before,"en");
  expect(sort.ok && sort.node.children?.[1]).toBe(item);
  const type=planListTypeChange(before,{first:0,last:0,picked:0,kind:"bullets"});
  expect(type.ok && type.sections[0].children?.[0]).toBe(item);
  const moved=nudgeListItem(d,path,item,1)!;
  expect(getNode(moved.doc,moved.path)).toBe(item);
  const indent=changeListLevel(moved.doc,moved.path,"indent")!;
  expect(getNode(indent.doc,indent.path)).toEqual(item);
  const outdent=changeListLevel(indent.doc,indent.path,"outdent")!;
  expect(getNode(outdent.doc,outdent.path)).toEqual(item);
  const flat:DNode={type:"list",props:{listInlineSeparator:"dot"},children:[{...item,children:[]}]};
  expect(hasListItemDetails(flat.children![0])).toBe(true);
  expect(allowsInlineList(flat)).toBe(false);
  expect(allowsInlineList({...flat,children:[plain("Plain")]})).toBe(true);
  expect(flat.props?.listInlineSeparator).toBe("dot");
});
