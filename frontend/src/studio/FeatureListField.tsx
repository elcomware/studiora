import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode, Doc } from "./doc";
import { featureListControl, featureStateControl, featureStates, setFeatureChoice } from "./featureList";

const captions={
  en:{type:"Feature comparison",state:"Availability",off:"Paused until the list uses ordinary bullets.",
    words:["No label","Included","Not included","Partly included"]},
  fr:{type:"Comparaison des fonctionnalités",state:"Disponibilité",off:"En pause tant que la liste n’utilise pas de puces ordinaires.",
    words:["Sans libellé","Inclus","Non inclus","Partiellement inclus"]},
};
export function FeatureListField({doc,path,node,latest,onChange}:{
  doc:Doc; path:string; node:DNode; latest:()=>Doc|null; onChange:(doc:Doc)=>void;
}) {
  const {locale}=useText(),id=useId(),copy=captions[locale === "fr" ? "fr" : "en"];
  const group=featureListControl(doc,path), mode=featureStateControl(doc,path), current=node.props?.featureState ?? "";
  if(group==="hidden" && mode==="hidden") return null;
  const set=(field:"featureList"|"featureState",value:string) => {
    const fresh=latest();
    if(!fresh)return;
    const next=setFeatureChoice(fresh,path,node,field,value);
    if(next!==fresh) onChange(next);
  };
  return <div className="field compact">
    {group !== "hidden" ? <label className="section-pricing-check">
      <input type="checkbox" checked={group!=="available"} aria-describedby={group==="dormant"?id+"-help":undefined}
        onChange={event=>set("featureList",event.target.checked?"true":"")} />{copy.type}
    </label> : <>
      <label htmlFor={id}>{copy.state}</label>
      <select id={id} value={current} aria-describedby={mode==="dormant"?id+"-help":undefined}
        onChange={event=>set("featureState",event.target.value)}>
        {featureStates.map((value,i)=><option key={value} value={value}
          disabled={mode==="dormant" && value!=="" && current!==value}>{copy.words[i]}</option>)}
      </select>
    </>}
    {(group==="dormant" || mode==="dormant") && <p className="muted small" id={id+"-help"}>{copy.off}</p>}
  </div>;
}
