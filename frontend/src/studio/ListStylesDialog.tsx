import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { usePrefs } from "../prefs";
import { getNode, type Doc, type DNode } from "./doc";
import { applyListStyle, removeListStyle, saveListStyle, type ListStyleEdit } from "./listStyleEdit";
import { changeListDefault } from "./newListDefaults";
import { ToolDialog } from "./ToolDialog";

const messages = {
  en: {
    title: "List styles",
    hint: "Reuse markers and numbering appearance. List text, links, and numbering order stay as they are.",
    saved: "Saved style", choose: "Choose a saved style", empty: "No styles saved for this list kind.",
    name: "New style name", save: "Save appearance", apply: "Apply style",
    remember: "Use for new lists", forgetDefault: "Stop using as default", defaultActive: "Default for new lists of this kind.", numberFinder: "Find Numbered list in the command finder (Ctrl+K).",
    forget: "Remove saved style", confirm: "Remove style", leave: "Lists already using this appearance won’t change.",
    errors: {
      stale: "The selected list changed. Close this dialog and reopen it.",
      name: "Enter a name of 1–64 characters.",
      duplicate: "That name is already used in this project.",
      limit: "This project already has 24 list styles.",
      ambiguous: "Lists of the same kind at the same level use different appearances.",
      incompatible: "This list uses an incompatible list kind or presentation.",
      invalid: "The list appearance is not supported.",
      palette: "A colour used in this style is missing from the palette.",
      missing: "This saved style is no longer available.",
      unchanged: "This list already has that appearance.",
    },
  },
  fr: {
    title: "Styles de liste",
    hint: "Réutilisez l’apparence des puces et des numéros sans modifier le texte, les liens ni l’ordre de numérotation.",
    saved: "Style enregistré", choose: "Choisir un style enregistré", empty: "Aucun style enregistré pour ce type de liste.",
    name: "Nom du nouveau style", save: "Enregistrer l’apparence", apply: "Appliquer le style",
    remember: "Utiliser pour les nouvelles listes", forgetDefault: "Ne plus utiliser par défaut", defaultActive: "Par défaut pour les nouvelles listes de ce type.", numberFinder: "Cherchez Liste numérotée dans la recherche de commandes (Ctrl+K).",
    forget: "Retirer le style enregistré", confirm: "Retirer le style", leave: "Les listes qui utilisent déjà cette apparence ne changeront pas.",
    errors: {
      stale: "La liste sélectionnée a changé. Fermez cette fenêtre puis rouvrez-la.",
      name: "Saisissez un nom de 1 à 64 caractères.",
      duplicate: "Ce nom est déjà utilisé dans ce projet.",
      limit: "Ce projet contient déjà 24 styles de liste.",
      ambiguous: "Des listes de même type et de même niveau ont des apparences différentes.",
      incompatible: "Le type ou la présentation de cette liste n’est pas compatible.",
      invalid: "Cette apparence de liste n’est pas prise en charge.",
      palette: "Une couleur de ce style est absente de la palette.",
      missing: "Ce style enregistré n’est plus disponible.",
      unchanged: "Cette liste a déjà cette apparence.",
    },
  },
} as const;

type Reason = Extract<ListStyleEdit,{ok:false}>["reason"];
export default function ListStylesDialog({ doc, selected, opened, latestDoc, onChange, onClose }:{
  doc: Doc; selected: string; opened:{path:string; original:DNode; selected:string};
  latestDoc:()=>Doc|null; onChange:(doc:Doc)=>void; onClose:()=>void;
}) {
  const copy=messages[usePrefs().interfaceLocale==="fr"?"fr":"en"];
  const {text}=useText();
  const id=useId();
  const [name,setName]=useState("");
  const [styleId,setStyleId]=useState("");
  const [reason,setReason]=useState<Reason|null>(null);
  const [confirm,setConfirm]=useState(false);
  const fresh= selected===opened.selected && getNode(doc,opened.path)===opened.original;
  const targetKind=opened.original.props?.ordered==="true"?"numbers":"bullets";
  const choices=(doc.listStyles??[]).filter(s=>!!s.levels[0]?.[targetKind]);
  const choice=choices.find(s=>s.id===styleId);
  const isDefault=!!choice && doc.listStyleDefaults?.[targetKind]===choice.id;
  const commit=(mode:"save"|"apply"|"remove"|"default")=>{
    const latest=latestDoc();
    if (!fresh || !latest) {setReason("stale");return;}
    const change=mode==="save"?saveListStyle(latest,opened.path,opened.original,name):
      choice?(mode==="remove"?removeListStyle(latest,choice):mode==="default"?changeListDefault(latest,choice,!isDefault):
        applyListStyle(latest,opened.path,opened.original,choice.id,choice)):null;
    if (!change) {setReason("missing");return;}
    if (change.ok) onChange(change.doc);
    else setReason(change.reason);
  };
  return <ToolDialog title={copy.title} hint={copy.hint} icon="list" size="compact"
    focusId={choices.length?`${id}-style`:`${id}-name`} onClose={onClose}
    actions={<button type="button" onClick={onClose}>{text("common.cancel")}</button>}>
    {!!choices.length ? <div className="field">
      <label htmlFor={`${id}-style`}>{copy.saved}</label>
      <select id={`${id}-style`} value={styleId} disabled={!fresh}
        onChange={e=>{setStyleId(e.target.value);setReason(null);setConfirm(false);}}>
        <option value="">{copy.choose}</option>
        {choices.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <div className="row">
        <button className="btn small" type="button" disabled={!fresh || !choice} onClick={()=>commit("apply")}>{copy.apply}</button>
        <button className="btn small" type="button" disabled={!fresh || !choice} onClick={()=>setConfirm(true)}>{copy.forget}</button>
      </div>
      {choice && <div className="field">
        <button className="btn small" type="button" disabled={!fresh} onClick={()=>commit("default")}>
          {isDefault ? copy.forgetDefault : copy.remember}
        </button>
        {isDefault && <p className="muted small">{copy.defaultActive}</p>}
        {targetKind==="numbers" && <p className="muted small">{copy.numberFinder}</p>}
      </div>}
      {confirm && <div className="field">
        <p className="muted small" role="status">{copy.leave}</p>
        <button className="btn small" type="button" disabled={!fresh || !choice} onClick={()=>commit("remove")}>{copy.confirm}</button>
      </div>}
    </div> : <p className="muted small">{copy.empty}</p>}
    <label className="field" htmlFor={`${id}-name`}>{copy.name}
      <input id={`${id}-name`} type="text" disabled={!fresh} value={name}
        onChange={e=>{setName(e.target.value);setReason(null);}} />
    </label>
    <button className="btn small" type="button" disabled={!fresh || !name.trim()} onClick={()=>commit("save")}>{copy.save}</button>
    {(!fresh || reason) && <p role="status" className="muted small">{copy.errors[fresh?reason!:"stale"]}</p>}
  </ToolDialog>;
}
