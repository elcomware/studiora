import type {DNode,Doc} from "./doc";
import {isFrenchPage} from "./designPack";
import {galleryLayouts, type GalleryLayout} from "./galleryModel";

const defined = (node: DNode) => Object.entries(node.props ?? {}).filter(([,v])=>v!==undefined);
const sameRole = (a: DNode,b: DNode) => a.type===b.type &&
  defined(a).length===defined(b).length && defined(a).every(([k,v])=>b.props?.[k]===v);
const slot = (node:DNode, role:string) => (node.children??[]).filter(c=>c.props?.sectionSlot===role);
const localPhoto = (src:string) => /^assets\/[^/\\?#\p{C}]+$/u.test(src) && !/^assets\/\.{1,2}$/.test(src) && !/%(?:2f|5c|2e)/i.test(src);

// The names under the three empty photos of a gallery made before galleries
// had layouts. They tell an untouched sample from the author's own words.
const samples = {en:["Opening image","Detail image","Closing image"], fr:["Image d’ouverture","Image de détail","Image de clôture"]};
export function legacyGallery(doc:Doc,pageId:string):DNode{
  const group=(props:DNode["props"],children:DNode[]):DNode=>({type:"group",props,children});
  const names=samples[isFrenchPage(doc,pageId)?"fr":"en"];
  return group({tag:"section",sectionCategory:"gallery",sectionFrame:"stack"},[
    group({sectionSlot:"lead"},[]),
    group({sectionSlot:"body"},[{type:"columns",props:{gap:"1.2rem"},children:names.map(text=>({type:"column",props:{width:"33.333%"},children:[
      group({},[{type:"image",props:{src:"",alt:""}},{type:"paragraph",props:{text,sectionSample:"true"}}])]}))}]),
  ]);
}

/** Isolated proof: convert only a known generated column scaffold.
 * The caller supplies the built-in from the owning page's exact language.
 * A null result leaves the author's whole tree unchanged. */
export function planLegacyGalleryUpgrade(section:DNode, stock:DNode, layout:GalleryLayout):DNode|null{
  if(!galleryLayouts.includes(layout)||section.type!=="group"||stock.type!=="group"||
    section.props?.sectionCategory!=="gallery"||stock.props?.sectionCategory!=="gallery"||
    section.props?.galleryLayout||stock.props?.galleryLayout) return null;
  const body=slot(section,"body"), ref=slot(stock,"body"), lead=slot(section,"lead");
  if(body.length!==1||ref.length!==1||lead.length!==1||lead[0].type!=="group"||
    body[0].type!=="group"||ref[0].type!=="group"||body[0].children?.length!==1||ref[0].children?.length!==1) return null;
  const grid=body[0].children[0], refGrid=ref[0].children[0];
  if(grid.type!=="columns"||!sameRole(grid,refGrid)||!grid.children?.length||grid.children.length!==refGrid.children?.length) return null;
  const retained:DNode[]=[], found=new Set<string>();
  for(let i=0;i<grid.children.length;i++){
    const column=grid.children[i], refColumn=refGrid.children[i];
    if(column.type!=="column"||!sameRole(column,refColumn)||column.children?.length!==1||refColumn.children?.length!==1) return null;
    const card=column.children[0],refCard=refColumn.children[0];
    if(card.type!=="group"||!sameRole(card,refCard)||card.children?.length!==2||refCard.children?.length!==2) return null;
    const [image, description]=card.children, [sampleImage,sampleText]=refCard.children;
    if(image.type!=="image"||sampleImage.type!=="image"||description.type!=="paragraph"||
      sampleText.type!=="paragraph"||image.children?.length||description.children?.length) return null;
    const sample = sameRole(description,sampleText) && description.props?.sectionSample==="true";
    const src=image.props?.src??"";
    if(!src){
      if(!sameRole(image,sampleImage)||!sample)return null;
      continue;
    }
    if(!localPhoto(src)||found.has(src.toLowerCase()))return null;
    // These authored actions cannot be represented by the viewer's image-open anchor.
    if(["url","href","page","intent"].some(k=>image.props?.[k])) return null;
    found.add(src.toLowerCase());
    if(sample){retained.push(image);continue;}
    // A meaningful rich/styled note belongs to the author. Do not flatten it.
    if(defined(description).length!==1||!description.props?.text?.trim()||description.props?.sectionSample)return null;
    const caption=description.props.text;
    if(image.props?.caption&&image.props.caption!==caption)return null;
    retained.push(image.props?.caption===caption?image:{...image,props:{...image.props,caption}});
  }
  if(!retained.length)return null;
  return {...section,props:{...section.props,galleryLayout:layout},
    children:(section.children??[]).map(child=>child===body[0]?{...child,children:retained}:child)};
}
