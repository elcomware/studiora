import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { getNode, parentOf, parsePath, updateNode, type DNode, type Doc } from "./doc";
import { ToolDialog } from "./ToolDialog";

const words = {
  en:{
    list:"Visitor list tools", item:"List item category", apply:"Apply",
    listHint:"Works in Static HTML and on WordPress or WooCommerce with the generated theme. Shared addresses include the active filters; keep the anchor stable.",
    itemHint:"Optional. Reuse the same category ID and label for items visitors should find together.",
    anchor:"List anchor", search:"Search", categories:"Category filter", initial:"Initial filter", batch:"Items to show first",
    label:"Category label", key:"Category ID", badAnchor:"Use a unique anchor such as campus-events.",
    badBatch:"Enter a number from 1 to 50, or leave it blank to show all items.",
    badCategory:"Give the category a plain label and a short ID like events.",
    categoryConflict:"Use one label for each category ID in this list.",
    stale:"The selection changed. Close and reopen this window."
  },
  fr:{
    list:"Outils de liste pour les visiteurs", item:"Catégorie de l’élément", apply:"Appliquer",
    listHint:"Disponible en HTML statique et avec le thème généré sur WordPress ou WooCommerce. L’adresse contient les filtres actifs ; conservez l’ancre.",
    itemHint:"Facultatif. Réutilisez le même identifiant et le même libellé pour regrouper des éléments.",
    anchor:"Ancre de la liste", search:"Recherche", categories:"Filtre par catégorie", initial:"Filtre par initiale", batch:"Nombre d’éléments à afficher d’abord",
    label:"Libellé de la catégorie", key:"Identifiant de la catégorie", badAnchor:"Utilisez une ancre unique, par exemple evenements-campus.",
    badBatch:"Saisissez un nombre de 1 à 50 ou laissez vide pour afficher tous les éléments.",
    badCategory:"Donnez un libellé et un identifiant court, par exemple evenements.",
    categoryConflict:"Utilisez un seul libellé par identifiant de catégorie dans cette liste.",
    stale:"La sélection a changé. Fermez et rouvrez cette fenêtre."
  },
} as const;

const listFields = ["anchor","visitorSearch","visitorCategories","visitorInitials","visitorBatch"] as const;
const itemFields = ["visitorCategoryKey","visitorCategoryLabel"] as const;
type Field = (typeof listFields | typeof itemFields)[number];
const shortKey = /^[a-z][a-z0-9-]{0,31}$/;
const publicAnchor = /^[a-z][a-z0-9-]{0,59}$/;

function anchorUsed(doc:Doc, path:string, snapshot:DNode, anchor:string):boolean {
  const p=parsePath(path);
  if(!p) return true;
  const owners=p.scope==="page"?doc.pages:p.scope==="part"?doc.parts:doc.templates;
  const used=(nodes: DNode[]):boolean=>nodes.some(node =>
    (node!==snapshot && node.props?.anchor===anchor) || used(node.children??[]));
  return used(owners?.find(owner=>owner.id===p.id)?.nodes??[]);
}

function validate(doc:Doc, path:string, snapshot:DNode, value:Partial<Record<Field,string>>, copy:(typeof words)[keyof typeof words]){
  if(snapshot.type==="list"){
    const anchor=value.anchor??"";
    const active=listFields.slice(1).some(key=>value[key]);
    if((active&&!anchor) || (anchor&&(!publicAnchor.test(anchor)||anchorUsed(doc,path,snapshot,anchor)))) return copy.badAnchor;
    if(value.visitorBatch&&!/^(?:[1-9]|[1-4][0-9]|50)$/.test(value.visitorBatch)) return copy.badBatch;
    if(value.visitorCategories){
      const pairs=new Map<string,string>();
      for(const {props} of snapshot.children??[]){
        const key=props?.visitorCategoryKey, label=props?.visitorCategoryLabel;
        if(!key||!label) continue;
        if(pairs.has(key)&&pairs.get(key)!==label) return copy.categoryConflict;
        pairs.set(key,label);
      }
    }
  }else{
    const key=value.visitorCategoryKey??"", label=value.visitorCategoryLabel??"";
    if(!!key!==!!label || (key&&(!shortKey.test(key)||[...label].length>60||/[\p{Cc}\p{Cs}]/u.test(label)))) return copy.badCategory;
    const parent=getNode(doc,parentOf(path));
    if(key&&parent?.children?.some(node=>node!==snapshot&&node.props?.visitorCategoryKey===key&&node.props?.visitorCategoryLabel!==label)) return copy.categoryConflict;
  }
  return "";
}

export default function VisitorListDialog({doc,path,snapshot,stale,latest,onApply,onClose}:{
  doc:Doc;path:string;snapshot:DNode;stale:boolean;latest:()=>Doc|null;onApply:(doc:Doc)=>void;onClose:()=>void;
}){
  const {text,locale}=useText();
  const copy=words[locale], id=useId();
  const list=snapshot.type==="list", keys=list?listFields:itemFields;
  const [fields,setFields]=useState(()=>Object.fromEntries(keys.map(key=>[key,snapshot.props?.[key]??""])) as Record<Field,string>);
  const [rejected,setRejected]=useState("");
  const value=Object.fromEntries(keys.map(key=>[key,fields[key].trim()])) as Partial<Record<Field,string>>;
  const issue=stale?copy.stale:rejected||validate(doc,path,snapshot,value,copy);
  const unchanged=keys.every(key=>value[key]===(snapshot.props?.[key]??""));
  const set=(key:Field,text:string)=>{
    setRejected("");
    setFields(prev=>({...prev,[key]:text}));
  };
  const apply=()=>{
    const current=latest();
    if(!current||getNode(current,path)!==snapshot){setRejected(copy.stale);return;}
    const error=validate(current,path,snapshot,value,copy);
    if(error){setRejected(error);return;}
    const next=updateNode(current,path,node=>{
      const props={...node.props};
      for(const key of keys){
        if(value[key]) props[key]=value[key];
        else delete props[key];
      }
      return {...node,props};
    });
    onApply(next);
  };
  return <ToolDialog title={list?copy.list:copy.item} hint={list?copy.listHint:copy.itemHint} icon="list" size="compact" focusId={id} onClose={onClose}
    actions={<><button type="button" onClick={onClose}>{text("common.cancel")}</button>
      <button type="button" className="primary" disabled={!!issue||unchanged} onClick={apply}>{copy.apply}</button></>}>
    {list?<><label className="field compact">{copy.anchor}
      <input id={id} value={fields.anchor} onChange={e=>set("anchor",e.target.value)} maxLength={60} />
    </label>
    {([["visitorSearch",copy.search],["visitorCategories",copy.categories],["visitorInitials",copy.initial]] as const).map(([key,label])=>
      <label className="pref-check" key={key}><input type="checkbox" checked={fields[key]==="true"} onChange={e=>set(key,e.target.checked?"true":"")} />{label}</label>)}
    <label className="field compact">{copy.batch}
      <input inputMode="numeric" value={fields.visitorBatch} onChange={e=>set("visitorBatch",e.target.value)} maxLength={2} />
    </label></>:<>
    <label className="field compact">{copy.label}
      <input id={id} value={fields.visitorCategoryLabel} dir="auto" onChange={e=>set("visitorCategoryLabel",e.target.value)} />
    </label>
    <label className="field compact">{copy.key}
      <input value={fields.visitorCategoryKey} onChange={e=>set("visitorCategoryKey",e.target.value)} maxLength={32} />
    </label></>}
    {issue&&<p className="small" role="status">{issue}</p>}
  </ToolDialog>;
}
