import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode, Doc } from "./doc";
import { stepListControl, stepListKinds, updateStepLayout, updateStepList } from "./stepList";

const copy = {
  en: { label:"Step markers", choices:["Native numbers","Circles","Squares","Large numbers"],
    single:"Very long numbers or a tight fit use native numbering.",
    layout:"Step layout", vertical:"Vertical", horizontal:"Horizontal when there’s room",
    fallback:"Short, flat lists can sit in a row. Narrow screens keep the steps stacked.",
    paused:"Horizontal layout is paused until you turn on styled step markers again.",
    dormant:"Paused in an unordered list. Choose Native numbers to clear it." },
  fr: { label:"Repères des étapes", choices:["Numéros natifs","Cercles","Carrés","Grands numéros"],
    single:"Les numéros très longs ou à l’étroit restent natifs.",
    layout:"Disposition des étapes", vertical:"Verticale", horizontal:"Horizontale si l’espace le permet",
    fallback:"Les listes courtes sans sous-étapes peuvent tenir sur une ligne. Sur écran étroit, elles restent empilées.",
    paused:"La disposition horizontale est en pause tant que les repères d’étapes ne sont pas réactivés.",
    dormant:"En pause dans une liste à puces. Choisissez Numéros natifs pour le désactiver." },
};

export function StepListField({doc,path,node,latest,onChange}:{
  doc:Doc; path:string; node:DNode; latest:()=>Doc|null; onChange:(doc:Doc)=>void;
}) {
  const id=useId(), {locale}=useText(), words=copy[locale === "fr" ? "fr" : "en"];
  const mode=stepListControl(node), selected=node.props?.listSteps ?? "";
  const layout=node.props?.stepLayout === "horizontal" ? "horizontal" : "";
  const canArrange=mode === "active" && !!selected;
  if(mode === "hidden" && !layout) return null;
  return <>
  {mode !== "hidden" && <div className="field compact">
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
  </div>}
  {(canArrange || layout) && <div className="field compact">
    <label htmlFor={id+"-layout"}>{words.layout}</label>
    <select id={id+"-layout"} value={layout} aria-describedby={id+"-layout-help"} onChange={e=>{
      const current=latest();
      if(!current) return;
      const next=updateStepLayout(current,path,node,e.target.value);
      if(next!==current) onChange(next);
    }}>
      <option value="">{words.vertical}</option>
      <option value="horizontal" disabled={!canArrange}>{words.horizontal}</option>
    </select>
    <p className="muted small" id={id+"-layout-help"}>{canArrange ? words.fallback : words.paused}</p>
  </div>}
  </>;
}
