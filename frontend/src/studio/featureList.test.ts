import { expect, it } from "vitest";
import { getNode, type Doc } from "./doc";
import { featureListControl, featureStateControl, setFeatureChoice } from "./featureList";
import { itemMarkerMode } from "./listItemMarker";

const listPath="page:home/0", itemPath=listPath+"/0";
const state=(list={}, line={})=>({schema:5,revision:2,pages:[{id:"home",nodes:[
  {type:"list",props:list,children:[{type:"list-item",props:{text:"Priority shipping",...line}}]},
]}]}) as unknown as Doc;

it("changes only the chosen item state and stores no localized status in the source text",()=>{
  const doc=state({}, {itemMarker:"cross", rich:"<strong>Priority shipping</strong>"});
  expect(featureListControl(doc,listPath)).toBe("available");
  expect(featureStateControl(doc,itemPath)).toBe("hidden");
  const active=setFeatureChoice(doc,listPath,getNode(doc,listPath)!,"featureList","true");
  expect(featureListControl(active,listPath)).toBe("active");
  expect(itemMarkerMode(active,itemPath)).toBe("dormant");
  const item=getNode(active,itemPath)!;
  const changed=setFeatureChoice(active,itemPath,item,"featureState","partial");
  expect(getNode(changed,itemPath)!.props).toEqual({...item.props,featureState:"partial"});
  expect(getNode(changed,itemPath)?.props?.text).toBe("Priority shipping");
  expect(setFeatureChoice(changed,itemPath,item,"featureState","")).toBe(changed);
});

it("retains and clears dormant availability without taking over native ordered or inline styles",()=>{
  for(const mode of [{ordered:"true"},{listInlineSeparator:"slash"}]) {
    const d=state({...mode,featureList:"true"}, {featureState:"excluded"});
    expect(featureListControl(d,listPath)).toBe("dormant");
    expect(featureStateControl(d,itemPath)).toBe("dormant");
    expect(setFeatureChoice(d,itemPath,getNode(d,itemPath)!,"featureState","included")).toBe(d);
    expect(getNode(setFeatureChoice(d,itemPath,getNode(d,itemPath)!,"featureState",""),itemPath)?.props?.featureState).toBeUndefined();
  }
});
