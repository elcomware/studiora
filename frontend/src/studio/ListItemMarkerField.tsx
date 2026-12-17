import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode, Doc } from "./doc";
import { itemMarkerMode, itemMarkers, updateItemMarker } from "./listItemMarker";

const captions = {
  en: {label:"Item marker",normal:"The mark is decorative. Put important meaning in the item text.",
    dormant:"Paused in a numbered or inline list. Choose Use list marker to clear it.",
    choices:["Use list marker","● Disc","○ Circle","■ Square","– Dash","→ Arrow","› Chevron","✓ Check","× Cross","★ Star","◆ Diamond"]},
  fr: {label:"Puce de l’élément",normal:"Le symbole est décoratif. Indiquez les informations importantes dans le texte.",
    dormant:"En pause dans une liste numérotée ou en ligne. Choisissez Puce de la liste pour l’effacer.",
    choices:["Puce de la liste","● Disque","○ Cercle","■ Carré","– Tiret","→ Flèche","› Chevron","✓ Coche","× Croix","★ Étoile","◆ Losange"]},
};
export function ListItemMarkerField({doc, path, node, latest, onChange}: {
  doc: Doc; path: string; node:DNode; latest: () => Doc | null; onChange: (doc: Doc) => void;
}) {
  const { locale }=useText();
  const id=useId(), copy=captions[locale === "fr" ? "fr" : "en"];
  const mode=itemMarkerMode(doc,path), chosen=node.props?.itemMarker ?? "";
  if(mode === "hidden") return null;
  return <div className="field compact">
    <label htmlFor={id}>{copy.label}</label>
    <select id={id} value={chosen} aria-describedby={id+"-help"} onChange={event=>{
      const fresh=latest();
      if(!fresh)return;
      const next=updateItemMarker(fresh,path,node,event.target.value);
      if(next!==fresh) onChange(next);
    }}>
      {itemMarkers.map((value,i)=><option key={value} value={value}
        disabled={mode === "dormant" && value !== "" && value !== chosen}>{copy.choices[i]}</option>)}
    </select>
    <p className="muted small" id={id+"-help"}>{mode === "active" ? copy.normal : copy.dormant}</p>
  </div>;
}
