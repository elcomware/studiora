import { describe, expect, test } from "vitest";
import type { Doc, DNode, SavedListStyle } from "./doc";
import { removeListStyle } from "./listStyleEdit";
import { changeListDefault, withNewListDefault } from "./newListDefaults";

const bullets:SavedListStyle={id:"notices",name:"Notice list",levels:[{bullets:{marker:"arrow",align:"optical",color:"accent"}}]};
const numbers:SavedListStyle={id:"registry",name:"Registry numbers",levels:[{numbers:{numberStyle:"upper-roman"}}]};
const doc={schema:14,revision:4,listStyles:[bullets,numbers],tokens:{colors:[{slug:"accent",name:"Accent",value:"#664488"}]},pages:[]} as unknown as Doc;
const list=(props:DNode["props"]={}, children:DNode[]=[]):DNode=>({type:"list",props,children});
const opted=(k:"bullets"|"numbers",id:string)=>
  ({...doc,listStyleDefaults:{[k]:id},schema:15});

describe("optional appearance for fresh native lists",()=>{
 test("stays off by default and only copies the same native kind onto a new list",()=>{
  const child={type:"list-item",props:{text:"Starting text"}} as DNode;
  const plain=list({},[child]);
  const ordinal=list({ordered:"true",start:"9",reversed:"true"},[child]);
  expect(withNewListDefault(doc,plain)).toBe(plain);
  expect(withNewListDefault(opted("bullets","notices"),plain)).toEqual({type:"list",props:{marker:"arrow",markerAlign:"optical",markerColor:"accent"},children:[child]});
  expect(withNewListDefault(opted("bullets","notices"),ordinal)).toBe(ordinal);
  const styled=withNewListDefault(opted("numbers","registry"),ordinal);
  expect(styled.props).toEqual({ordered:"true",start:"9",reversed:"true",numberStyle:"upper-roman"});
  expect(styled.children).toBe(ordinal.children);
  expect(plain.props).toEqual({});
  expect(ordinal.props?.numberStyle).toBeUndefined();
 });
 test("fails closed for a missing, wrong-kind or invalid default and nonordinary lists",()=>{
  const plain=list({});
  expect(withNewListDefault(opted("bullets","registry"),plain)).toBe(plain);
  expect(withNewListDefault(opted("bullets","no-such-id"),plain)).toBe(plain);
  const invalid={...opted("bullets","notices"),tokens:{...doc.tokens,colors:[]}};
  expect(withNewListDefault(invalid,plain)).toBe(plain);
  const special=list({listInlineSeparator:"bar"});
  expect(withNewListDefault(opted("bullets","notices"),special)).toBe(special);
  const styled=list({marker:"check"});
  expect(withNewListDefault(opted("bullets","notices"),styled)).toBe(styled);
  const other={type:"paragraph",props:{text:"Keep"}} as DNode;
  expect(withNewListDefault(opted("bullets","notices"),other)).toBe(other);
 });
 test("opt-in and clear affect only project defaults; stale choices and default removal cannot leave a dead reference",()=>{
  expect(changeListDefault(doc,{...bullets},true)).toEqual({ok:false,reason:"stale"});
  const a=changeListDefault(doc,bullets,true);
  expect(a).toMatchObject({ok:true,doc:{schema:15,listStyleDefaults:{bullets:"notices"}}});
  if(!a.ok) return;
  const b=changeListDefault(a.doc,numbers,true);
  expect(b).toMatchObject({ok:true,doc:{schema:15,listStyleDefaults:{bullets:"notices",numbers:"registry"}}});
  if(!b.ok) return;
  expect(b.doc.pages).toBe(doc.pages);
  expect(changeListDefault(b.doc,bullets,true)).toEqual({ok:false,reason:"unchanged"});
  const removed=removeListStyle(b.doc,bullets);
  if(!removed.ok) throw Error("expected named style removal");
  expect(removed.doc.listStyleDefaults).toEqual({numbers:"registry"});
  expect(removed.doc.pages).toBe(doc.pages);
  const cleared=changeListDefault(removed.doc,numbers,false);
  if(!cleared.ok) throw Error("expected default removal");
  expect(cleared.doc.listStyleDefaults).toBeUndefined();
  expect(cleared.doc.schema).toBe(15);
 });
});
