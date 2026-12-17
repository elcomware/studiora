import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode, Doc } from "./doc";
import { stepListControl, stepListKinds, updateStepList } from "./stepList";

const copy = {
  en: { label:"Step markers", choices:["Native numbers","Circles","Squares","Large numbers"],
    single:"Step markers use one column. Very long numbers or a tight fit use native numbering.",
    dormant:"Paused in an unordered list. Choose Native numbers to clear it." },
  fr: { label:"Repères des étapes", choices:["Numéros natifs","Cercles","Carrés","Grands numéros"],
    single:"Les étapes restent sur une colonne. Les numéros très longs ou à l’étroit restent natifs.",
    dormant:"En pause dans une liste à puces. Choisissez Numéros natifs pour le désactiver." },
};

export function StepListField({doc,path,node,latest,onChange}:{
  doc:Doc; path:string; node:DNode; latest:()=>Doc|null; onChange:(doc:Doc)=>void;
}) {
  const id=useId(), {locale}=useText(), words=copy[locale === "fr" ? "fr" : "en"];
  const mode=stepListControl(node), selected=node.props?.listSteps ?? "";
  if(mode === "hidden") return null;
  return <div className="field compact">
    <label htmlFor={id}>{words.label}</label>
    <select id={id} value={selected} aria-describedby={selected ? id+"-help":undefined} onChange={e=>{
      const current=latest();
      if(!current) return;
      const next=updateStepList(current,path,node,e.target.value);
      if(next!==current) onChange(next);
    }}>
      {stepListKinds.map((k,i)=><option key={k} value={k}
        disabled={mode === "dormant" && k !== "" && k !== selected}>{words.choices[i]}</option>)}
    </select>
    {selected && <p className="muted small" id={id+"-help"}>{mode === "dormant" ? words.dormant : words.single}</p>}
  </div>;
}
