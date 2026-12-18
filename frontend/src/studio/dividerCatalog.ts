import type { DNode, Props } from "./doc";

export const dividerFamilies = ["lines", "icons", "text", "shapes", "space", "decorative"] as const;
export type DividerFamily = typeof dividerFamilies[number];
export const dividerStyles = ["solid", "dashed", "dotted", "double", "groove", "fade"] as const;
export type DividerRecipe = { id: string; family: DividerFamily; name: [string, string]; props: Props; copy?: [string, string] };
const recipe = (family: DividerFamily, id: string, en: string, fr: string, props: Props, copy?: [string,string]): DividerRecipe =>
  ({ family, id, name: [en, fr], props, copy });
const named = (family: DividerFamily, kind: string, prop: string, items: [string, string, string][]): DividerRecipe[] =>
  items.map(([key, en, fr]) => recipe(family, `${family}-${key}`, en, fr, { dividerKind: kind, [prop]: key }));

const lineNames: [string,string,string][] = [
  ["solid","Solid rule","Filet continu"],["dashed","Dashed rule","Filet discontinu"],["dotted","Dotted rule","Filet pointillé"],
  ["double","Double rule","Filet double"],["groove","Engraved rule","Filet gravé"],["fade","Fading rule","Filet dégradé"],
];
const letters: [string,string,string,string,string][] = [
  ["asterism","Asterism","Astérisme","⁂","⁂"],["interlude","Interlude","Interlude","Interlude","Interlude"],
  ["chapter","Chapter marker","Repère de chapitre","Chapter I","Chapitre I"],["roman","Roman numeral","Chiffre romain","II","II"],
  ["endmark","Closing mark","Signe de fin","Fin","Fin"],["points","Three stars","Trois étoiles","* * *","* * *"],
  ["glyph","Small flourish","Petit fleuron","❧","❧"],["clause","Section marker","Repère de section","§","§"],
  ["pause","Quiet pause","Pause","· · ·","· · ·"],["sequence","Sequence number","Numéro de séquence","01","01"],
];
const spaces: [string,string,string,string,string][] = [
  ["hairline","Hairline space","Espace très fin","4px","4px"],["tight","Tight space","Espace serré","8px","8px"],
  ["short","Short space","Espace court","12px","8px"],["standard","Standard space","Espace standard","24px","16px"],
  ["generous","Generous space","Espace généreux","36px","24px"],["chapter","Chapter space","Espace de chapitre","48px","24px"],
  ["section","Section space","Espace de section","64px","32px"],["hero","Hero space","Grand espace","96px","40px"],
];
export const dividerRecipes: readonly DividerRecipe[] = [
  ...lineNames.flatMap(([id,en,fr]) => [
    recipe("lines", `rule-${id}`, en, fr,{dividerKind:"line",dividerStyle:id}),
    recipe("lines", `extended-${id}`, `${en}, full width`, `${fr}, pleine largeur`, {dividerKind:"line",dividerStyle:id,boxWidth:"100%",dividerAlign:"start"}),
  ]),
  ...named("icons","icon","dividerIcon",[
    ["star","Star emblem","Emblème étoile"],["heart","Heart emblem","Emblème cœur"],["leaf","Leaf emblem","Emblème feuille"],
    ["shape-wave","Wave emblem","Emblème vague"],["shape-diamond","Diamond emblem","Emblème losange"],["shape-flag","Flag emblem","Emblème drapeau"],
    ["shape-circle","Circle emblem","Emblème cercle"],["map-pin","Pin emblem","Emblème repère"],["check","Check emblem","Emblème coche"],
    ["globe","Globe emblem","Emblème globe"],
  ]),
  ...letters.map(([id,en,fr,copyEn,copyFr]) => recipe("text",`text-${id}`,en,fr,{dividerKind:"text"},[copyEn,copyFr])),
  ...named("shapes","shape","dividerShape",[
    ["wave","Gentle wave","Vague douce"],["trough","Rolling trough","Creux ondulé"],["slant","Falling slant","Pente descendante"],
    ["rise","Rising slant","Pente ascendante"],["curve","Sweeping curve","Grande courbe"],["arch","Centered arch","Arche centrée"],
    ["steps","Descending steps","Marches descendantes"],["stairs","Ascending stairs","Marches ascendantes"],["zigzag","Regular zigzag","Zigzag régulier"],
    ["teeth","Saw teeth","Dents de scie"],["cloud","Cloud bank","Banc de nuages"],["torn","Torn edge","Bord déchiré"],
  ]),
  ...spaces.map(([id,en,fr,height,mobile]) => recipe("space",`space-${id}`,en,fr,{dividerSpecimen:"true",height,dividerSpaceMobile:mobile})),
  ...named("decorative","decorative","dividerOrnament",[
    ["triple","Triple hairline","Trois filets"],["diamonds","Diamond rule","Filet à losange"],["split","Split point","Pointe fendue"],
    ["braid","Braided rule","Tresse"],["pips","Beaded rule","Filet de perles"],["bracket","Bracketed rule","Filet à crochets"],
    ["stitch","Running stitch","Point courant"],["ripple","Ripple ornament","Ornement ondulé"],
  ]),
];

// Discovery tags, not style presets. In particular, a search for “gold” does
// not override the site's palette when a suggested specimen is inserted.
const discoveryTags: readonly [en: string, fr: string, specimens: readonly string[]][] = [
  ["minimal simple", "minimal épuré simple", ["rule-solid", "extended-solid", "rule-dotted", "extended-dotted", "space-tight", "text-pause", "decorative-triple"]],
  ["gold gilded elegant", "doré or élégant", ["rule-groove", "extended-groove", "icons-star", "icons-shape-diamond", "decorative-diamonds", "decorative-braid"]],
  ["wave ripple", "vague ondulation", ["shapes-wave", "shapes-trough", "icons-shape-wave", "decorative-ripple"]],
  ["ornament flourish", "ornement fleuron", ["text-glyph", "decorative-stitch", "decorative-braid", "decorative-pips"]],
];

function searchKey(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "")
    .replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function matchesDividerSearch(item: DividerRecipe, familyLabel: string, query: string, french: boolean) {
  const key = searchKey(query);
  if (!key) return true;
  const tags = discoveryTags.filter(group => group[2].includes(item.id)).map(group => group[french ? 1 : 0]);
  const searchable = searchKey([item.name[french ? 1 : 0], familyLabel, ...tags].join(" "));
  return key.split(" ").every(term => searchable.includes(term));
}

export function dividerNode(item: DividerRecipe, french: boolean): DNode {
  return {type:item.family === "space" ? "spacer" : "separator",
    props:{...item.props,...(item.copy ? {dividerText:item.copy[french ? 1 : 0]} : {})}};
}

export function retainDividerStyle(next: DNode, original?: DNode): DNode {
  if (!original) return next;
  const props = {...next.props};
  const later = ["anchor", "margin", "marginTop", "marginRight", "marginBottom", "marginLeft"];
  // These properties describe shared dimensions and tokens rather than a
  // particular recipe's shape or center content.
  if (next.type === original.type) later.push("boxWidth", "boxHeight", "color", "borderColor", "borderWidth", "dividerTopic");
  if (next.type === "separator" && original.type === "separator") {
    const hasCenter = (kind: string | undefined) => kind === "icon" || kind === "text" || kind === "image";
    if (next.props?.dividerKind && original.props?.dividerKind) later.push("dividerAlign");
    if (next.props?.dividerKind === "line" && original.props?.dividerKind === "line") later.push("dividerFixedColor");
    if (hasCenter(next.props?.dividerKind) && hasCenter(original.props?.dividerKind)) later.push("dividerGap");
  }
  if (next.type === "spacer" && original.type === "spacer") {
    later.push("height", "dividerSpace", "dividerSpaceTablet", "dividerSpaceMobile");
  }
  for (const [key,value] of Object.entries(original.props ?? {})) {
    if (later.includes(key.split("@")[0])) props[key] = value;
  }
  return {...next,props};
}
