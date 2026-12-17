import { expect, it } from "vitest";
import { getNode, type Doc } from "./doc";
import { stepListControl, updateStepList } from "./stepList";
const path="page:home/0";
const make=(props:Record<string,string>)=>({schema:7,revision:2,pages:[{id:"home",nodes:[{type:"list",props,children:[{type:"list-item",props:{text:"First step"}}]}]}]}) as unknown as Doc;
it("uses a known marker style and retains the existing native numbering and balanced-column preference",()=>{
 const doc=make({ordered:"true",reversed:"true",start:"9",listColumns:"3"});
 const n=getNode(doc,path)!;
 expect(stepListControl(n)).toBe("active");
 const next=updateStepList(doc,path,n,"circle");
 expect(getNode(next,path)?.props).toEqual({...n.props,listSteps:"circle"});
 expect(updateStepList(next,path,n,"large")).toBe(next);
 expect(updateStepList(doc,path,n,"url(no)")).toBe(doc);
});
it("lets an unordered list clear a dormant choice but not activate one",()=>{
 const doc=make({listSteps:"square"}),n=getNode(doc,path)!;
 expect(stepListControl(n)).toBe("dormant");
 expect(updateStepList(doc,path,n,"circle")).toBe(doc);
 expect(getNode(updateStepList(doc,path,n,""),path)?.props?.listSteps).toBeUndefined();
});
