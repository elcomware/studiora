import {
  getNode, updateNode, type DNode, type Doc, type ListStyleAppearance,
  type ListStyleLevel, type SavedListStyle,
} from "./doc";
import { tokenSlug } from "./tokenTools";

// Paired with the bounded catalog contract in design/list_styles.go.
const maxLevels = 6, maxStyles = 24, styleSchema = 14;
const byteControls = /[\u0000-\u001f\u007f-\u009f]/u;
const markers = ["disc", "circle", "square", "dash", "arrow", "chevron", "check", "cross", "star", "diamond"];
const numbering = ["decimal", "decimal-leading-zero", "lower-alpha", "upper-alpha", "lower-roman", "upper-roman"];
type Kind = "bullets" | "numbers";
type Reason = "stale" | "name" | "duplicate" | "limit" | "ambiguous" | "incompatible" | "invalid" | "palette" | "missing" | "unchanged";
export type ListStyleEdit = {ok:true; doc:Doc} | {ok:false; reason:Reason};
type Failure = {ok:false; reason:Reason};
const refuse = (reason:Reason):Failure => ({ok:false,reason});
const kind = (n:DNode):Kind => n.props?.ordered === "true" ? "numbers" : "bullets";
const special = (n:DNode) => !!(n.props?.listInlineSeparator || n.props?.listSteps || n.props?.featureList === "true");

function problem(appearance:ListStyleAppearance, k:Kind, doc:Doc):Reason | null {
  if (appearance.color && !doc.tokens.colors?.some(c => c.slug===appearance.color)) return "palette";
  if ((appearance.scale && !["compact","large"].includes(appearance.scale)) ||
      (appearance.gap && !["small","wide"].includes(appearance.gap))) return "invalid";
  if (k==="numbers") {
    return appearance.marker || appearance.align || (appearance.numberStyle && !numbering.includes(appearance.numberStyle)) ? "invalid" : null;
  }
  return appearance.numberStyle || (appearance.marker && !markers.includes(appearance.marker)) ||
    (appearance.align && (appearance.align!=="optical" || !["arrow","chevron"].includes(appearance.marker ?? ""))) ? "invalid" : null;
}

function captureAppearance(n:DNode,k:Kind):ListStyleAppearance {
  const p = n.props ?? {};
  const out:ListStyleAppearance = {};
  if (p.markerColor) out.color=p.markerColor;
  if (p.markerScale) out.scale=p.markerScale;
  if (p.markerGap) out.gap=p.markerGap;
  if (k==="numbers") {
    if (p.numberStyle) out.numberStyle=p.numberStyle;
  } else {
    if (p.marker) out.marker=p.marker;
    if (p.markerAlign) out.align=p.markerAlign;
  }
  return out;
}

function inspect(n:DNode, depth:number, each:(n:DNode,d:number)=>Reason | null):Reason | null {
  if (n.type!=="list" || depth >= maxLevels) return "invalid";
  const issue=each(n,depth);
  if (issue) return issue;
  for (const item of n.children ?? []) {
    if (item.type!=="list-item") return "invalid";
    for (const child of item.children ?? []) {
      const inner=inspect(child,depth+1,each);
      if (inner) return inner;
    }
  }
  return null;
}

export function saveListStyle(doc:Doc,path:string,original:DNode,name:string):ListStyleEdit {
  if (getNode(doc,path)!==original) return refuse("stale");
  name=name.trim();
  if (!name || Array.from(name).length>64 || byteControls.test(name)) return refuse("name");
  const catalog=doc.listStyles ?? [];
  if (catalog.some(s=>s.name.toLowerCase()===name.toLowerCase())) return refuse("duplicate");
  if (catalog.length>=maxStyles) return refuse("limit");
  const levels:ListStyleLevel[]=[];
  const issue=inspect(original,0,(n,depth)=>{
    if (special(n)) return "incompatible";
    const k=kind(n), appearance=captureAppearance(n,k);
    const invalid=problem(appearance,k,doc);
    if (invalid) return invalid;
    const level=levels[depth] ?? (levels[depth]={});
    if (level[k] && JSON.stringify(level[k])!==JSON.stringify(appearance)) return "ambiguous";
    level[k]=appearance;
    return null;
  });
  if (issue) return refuse(issue);
  const profile={id:tokenSlug(name,catalog.map(s=>s.id)),name,levels};
  return {ok:true,doc:{...doc,schema:Math.max(doc.schema,styleSchema),listStyles:[...catalog,profile]}};
}

function applyLevel(n:DNode,levels:ListStyleLevel[],depth:number):DNode {
  if (depth>=levels.length) return n;
  const k=kind(n), appearance=levels[depth][k];
  let props=n.props;
  if (appearance) {
    const owned:Record<string,string | undefined> = {markerColor:appearance.color,markerScale:appearance.scale,markerGap:appearance.gap};
    if (k==="numbers") owned.numberStyle=appearance.numberStyle;
    else {owned.marker=appearance.marker;owned.markerAlign=appearance.align;}
    for (const [key,value] of Object.entries(owned)) {
      if ((n.props?.[key] ?? "")===(value ?? "")) continue;
      if (props===n.props) props={...props};
      if (value) props![key]=value;
      else delete props![key];
    }
  }
  let children=n.children;
  n.children?.forEach((item,index)=>{
    let nested=item.children;
    item.children?.forEach((node,j)=>{
      const next=applyLevel(node,levels,depth+1);
      if (next===node) return;
      if (nested===item.children) nested=[...nested!];
      nested![j]=next;
    });
    if (nested===item.children) return;
    if (children===n.children) children=[...children!];
    children![index]={...item,children:nested};
  });
  return props===n.props && children===n.children ? n : {...n,props,children};
}

export function applyListStyle(doc:Doc,path:string,original:DNode,id:string,captured?:SavedListStyle):ListStyleEdit {
  if (getNode(doc,path)!==original) return refuse("stale");
  const style=doc.listStyles?.find(s=>s.id===id);
  if (!style) return refuse("missing");
  if (captured && style!==captured) return refuse("stale");
  if (!style.levels?.length || style.levels.length>maxLevels) return refuse("invalid");
  const root=style.levels[0];
  if (!!root.bullets===!!root.numbers) return refuse("invalid");
  if (original.type!=="list" || !root[kind(original)]) return refuse("incompatible");
  for (const level of style.levels) {
    if (!level.bullets && !level.numbers) return refuse("invalid");
    for (const k of ["bullets","numbers"] as const) {
      const a=level[k], invalid=a && problem(a,k,doc);
      if (invalid) return refuse(invalid);
    }
  }
  const issue=inspect(original,0,(n,d)=>style.levels[d]?.[kind(n)] && special(n) ? "incompatible" : null);
  if (issue) return refuse(issue);
  const next=applyLevel(original,style.levels,0);
  if (next===original) return refuse("unchanged");
  return {ok:true,doc:updateNode(doc,path,()=>next)};
}

export function removeListStyle(doc:Doc,captured:SavedListStyle):ListStyleEdit {
  const catalog=doc.listStyles ?? [];
  const current=catalog.find(s=>s.id===captured.id);
  if (!current) return refuse("missing");
  if (current!==captured) return refuse("stale");
  const next={...doc,listStyles:catalog.filter(s=>s!==captured)};
  if (doc.listStyleDefaults?.bullets===captured.id || doc.listStyleDefaults?.numbers===captured.id) {
    const defaults={...doc.listStyleDefaults};
    if (defaults.bullets===captured.id) delete defaults.bullets;
    if (defaults.numbers===captured.id) delete defaults.numbers;
    if (defaults.bullets || defaults.numbers) next.listStyleDefaults=defaults;
    else delete next.listStyleDefaults;
  }
  return {ok:true,doc:next};
}
