import { expect, it } from "vitest";
import { getNode, insert, insertable, remove, spec, type Doc } from "./doc";

it("creates valid native term pairs and never drops the required explanation",()=>{
  const list=spec("description-list")!.make({} as Doc);
  const d={schema:6,revision:1,pages:[{id:"home",nodes:[list]}]} as Doc;
  const p="page:home/0", pair=p+"/0", detail=pair+"/0";
  expect(getNode(d,detail)?.type).toBe("paragraph");
  expect(insertable(d,"page","description-item")).toEqual([]);
  expect(insert(d,pair,{type:"paragraph",props:{text:"Extra"}})).toBeNull();
  expect(remove(d,detail)).toBe(d);
  const newPair=spec("description-item")!.make(d);
  expect(insert(d,"page:home",newPair)).toBeNull();
  const extended=insert(d,p,newPair)!;
  expect(getNode(extended.doc,extended.path+"/0")?.props?.text).toBe("Definition");
  expect(getNode(d,p)?.children?.length).toBe(1);
});
