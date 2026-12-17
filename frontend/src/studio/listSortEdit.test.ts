import { describe, expect, it } from "vitest";
import { getNode, setProp, type DNode, type Doc } from "./doc";
import { applyListSort, listSortLanguage } from "./listSortEdit";
const testDoc = () => {
  const list:DNode={type:"list",children:["Zed","Åke"].map(text=>({type:"list-item",props:{text}}))};
  return {list,doc:{pages:[{id:"translated",language:"sv",nodes:[list,{type:"paragraph",props:{text:"Original"}}]}],site:{language:"fr",locales:[{tag:"sv",label:"Svenska"}]}} as Doc};
};
const path="page:translated/0";
describe("list sort scoped transaction",()=>{
  it("uses registered page language and the site's language as a default",()=>{
    const {doc}=testDoc();
    expect(listSortLanguage(doc,path)).toBe("sv");
    expect(listSortLanguage(doc,"part:sidebar/0")).toBe("fr");
    expect(listSortLanguage({...doc,site:{language:"fr"}},path)).toBe("fr");
  });
  it("keeps disjoint edits, maps the selected original row, and is a no-op when already sorted",()=>{
    const {doc,list}=testDoc();
    expect(applyListSort(doc,path,list,"sv",0)).toEqual({ok:true,doc,path:path+"/0"});
    const fr={...doc,site:{language:"fr"}};
    const neighbor=setProp(fr,"page:translated/1","text","Later edit");
    const sorted=applyListSort(neighbor,path,list,"fr",0);
    expect(sorted.ok&&sorted.path).toBe(path+"/1");
    expect(sorted.ok&&getNode(sorted.doc,path+"/1")).toBe(list.children?.[0]);
    expect(sorted.ok&&getNode(sorted.doc,"page:translated/1")?.props?.text).toBe("Later edit");
  });
  it("rejects changed snapshots, newly changed page language, noncanonical paths and invalid selection",()=>{
    const {doc,list}=testDoc();
    const changed=setProp(doc,path+"/0","text","Changed");
    expect(applyListSort(changed,path,list,"sv",0)).toEqual({ok:false,reason:"stale"});
    expect(applyListSort({...doc,site:{language:"fr"}},path,list,"sv",0)).toEqual({ok:false,reason:"stale"});
    expect(applyListSort(doc,"page:translated/00",list,"sv",0)).toEqual({ok:false,reason:"stale"});
    expect(applyListSort(doc,path,list,"sv",2)).toEqual({ok:false,reason:"stale"});
  });
});
