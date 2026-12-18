import type { Doc, DNode, ListStyleAppearance, SavedListStyle } from "./doc";
import type { ListStyleEdit } from "./listStyleEdit";

const schema=15;
type Kind="bullets"|"numbers";

function profileKind(style:SavedListStyle):Kind|null {
  const root=style.levels?.[0];
  return root?.bullets && !root.numbers ? "bullets" : root?.numbers && !root.bullets ? "numbers" : null;
}

export function changeListDefault(doc:Doc,captured:SavedListStyle,enabled:boolean):ListStyleEdit {
  const style=doc.listStyles?.find(p=>p.id===captured.id);
  if (style!==captured) return {ok:false,reason:"stale"};
  const kind=profileKind(style);
  if (!kind) return {ok:false,reason:"invalid"};
  const defaults={...doc.listStyleDefaults};
  if (enabled) {
    if (defaults[kind]===style.id) return {ok:false,reason:"unchanged"};
    defaults[kind]=style.id;
    return {ok:true,doc:{...doc,schema:Math.max(schema,doc.schema),listStyleDefaults:defaults}};
  }
  if (defaults[kind]!==style.id) return {ok:false,reason:"unchanged"};
  delete defaults[kind];
  const next={...doc};
  if (defaults.bullets || defaults.numbers) next.listStyleDefaults=defaults;
  else delete next.listStyleDefaults;
  return {ok:true,doc:next};
}

const appearanceKeys = ["marker","markerColor","markerScale","markerGap","markerAlign","numberStyle"];
const markers = ["disc","circle","square","dash","arrow","chevron","check","cross","star","diamond"];
const numbering = ["decimal","decimal-leading-zero","lower-alpha","upper-alpha","lower-roman","upper-roman"];
function valid(a:ListStyleAppearance,k:Kind,doc:Doc) {
  if (a.color && !doc.tokens.colors?.some(c=>c.slug===a.color)) return false;
  if ((a.scale && !["compact","large"].includes(a.scale)) ||
      (a.gap && !["small","wide"].includes(a.gap))) return false;
  if (k==="numbers") return !a.marker && !a.align && (!a.numberStyle || numbering.includes(a.numberStyle));
  return !a.numberStyle && (!a.marker || markers.includes(a.marker)) &&
    (!a.align || (a.align==="optical" && ["arrow","chevron"].includes(a.marker ?? "")));
}

// Apply a writer's opt-in only when an insertion command explicitly marks
// a new unstyled native list. This is never used for paste, imports, an
// existing list's numbering switch or propagation across a document.
export function withNewListDefault(doc:Doc,node:DNode):DNode {
  const p=node.props ?? {};
  if (node.type!=="list" || !doc.listStyleDefaults || p.listInlineSeparator || p.featureList || p.listSteps ||
    appearanceKeys.some(key=>!!p[key])) return node;
  const kind=p.ordered==="true"?"numbers":"bullets";
  const id=doc.listStyleDefaults[kind];
  if (!id) return node;
  const profile=doc.listStyles?.find(s=>s.id===id);
  const a=profile && profileKind(profile)===kind ? profile.levels[0][kind] : undefined;
  if (!a || !valid(a,kind,doc)) return node;
  const props={...p};
  if (a.color) props.markerColor=a.color;
  if (a.scale) props.markerScale=a.scale;
  if (a.gap) props.markerGap=a.gap;
  if (kind==="numbers") { if (a.numberStyle) props.numberStyle=a.numberStyle; }
  else {
    if (a.marker) props.marker=a.marker;
    if (a.align) props.markerAlign=a.align;
  }
  return Object.keys(props).length===Object.keys(p).length?node:{...node,props};
}
