import {describe, expect, it} from "vitest";
import {makeSection} from "./sectionCatalog";
import {readGallery} from "./galleryModel";
import {planLegacyGalleryUpgrade} from "./galleryUpgrade";
import simple from "../../../starters/designs/simple.json?raw";
import type {DNode, Doc} from "./doc";

function fixture(lang = "en") {
  const doc = JSON.parse(simple) as Doc;
  doc.site = {...doc.site, language: lang};
  const id = doc.pages![0].id;
  const pick = () => makeSection(doc, id, "gallery", "stack");
  const original = pick(), stock = pick();
  const cells = original.children![1].children![0].children!.map(col => col.children![0]);
  return {original, stock, cells};
}
const photo = (src: string, caption?: string): DNode => ({type:"image", props:{src, alt:"Author’s photo", anchor:src.split("/").pop()?.split(".")[0], ...(caption ? {caption}: {})}});

describe("DEV-SEC-10 legacy gallery matcher (scratch)", () => {
  it.each(["en","fr"])("carries roles from a known %s legacy scaffold without duplicating published content", lang => {
    const {original, stock, cells} = fixture(lang);
    const first = photo("assets/first.webp", "First field visit");
    const second = photo("assets/second.webp");
    cells[0].children![0]=first;
    cells[1].children![0]=second;
    cells[1].children![1]={type:"paragraph",props:{text:"Crédit de la deuxième photo"}};
    original.children![0].children![0].props={text:"Our authored headline",level:"2",anchor:"author-head"};
    const direct: DNode={type:"button",props:{text:"Read the field report",page:"about"}};
    original.children!.push(direct);
    const originalBytes=JSON.stringify(original);
    const next=planLegacyGalleryUpgrade(original,stock,"filmstrip")!;
    expect(next).not.toBeNull();
    expect(next.children![0]).toBe(original.children![0]);
    expect(next.children![2]).toBe(direct);
    expect(next.children![1].children![0]).toBe(first);
    const gallery=readGallery(next)!;
    expect(gallery.layout).toBe("filmstrip");
    expect(gallery.photos.map(x=>x.node.props)).toEqual([
      first.props,{...second.props,caption:"Crédit de la deuxième photo"},
    ]);
    expect(JSON.stringify(original)).toBe(originalBytes);
    expect(planLegacyGalleryUpgrade(next,stock,"mosaic")).toBeNull();
  });

  it("does not activate a new rendering mode for an empty legacy sample",()=>{
    const {original,stock}=fixture();
    expect(planLegacyGalleryUpgrade(original,stock,"mosaic")).toBeNull();
  });

  it("refuses duplicate, external, or strangely positioned images and stale stock",()=>{
    const {original,stock,cells}=fixture();
    cells[0].children![0]=photo("assets/first.webp");
    cells[1].children![0]=photo("assets/first.webp","Different handwritten caption");
    expect(planLegacyGalleryUpgrade(original,stock,"grid")).toBeNull();
    cells[1].children![0]=photo("https://example.invalid/remote.png");
    expect(planLegacyGalleryUpgrade(original,stock,"grid")).toBeNull();
    cells[1].children![0]=photo("assets/second.webp");
    original.children!.push({type:"group",props:{sectionSlot:"body"},children:[]});
    expect(planLegacyGalleryUpgrade(original,stock,"grid")).toBeNull();
    original.children!.pop();
    expect(planLegacyGalleryUpgrade(original,fixture("fr").stock,"grid")).toBeNull();
  });

  it("refuses to drop an authored layout property, rich description, external link, or competing caption",()=>{
    const {original,stock,cells}=fixture();
    cells[0].children![0]=photo("assets/first.webp","Original caption");
    cells[0].children![1]={type:"paragraph",props:{text:"Competing caption"}};
    expect(planLegacyGalleryUpgrade(original,stock,"grid")).toBeNull();
    cells[0].children![1]={type:"paragraph",props:{text:"Original caption", fontWeight:"700"}};
    expect(planLegacyGalleryUpgrade(original,stock,"grid")).toBeNull();
    cells[0].children![1]=stock.children![1].children![0].children![0].children![0].children![1];
    const link: DNode={type:"button",props:{text:"More",url:"https://example.invalid/story"}};
    cells[0].children!.push(link);
    expect(planLegacyGalleryUpgrade(original,stock,"grid")).toBeNull();
    cells[0].children!.pop();
    cells[0].props={anchor:"handmade-card"};
    expect(planLegacyGalleryUpgrade(original,stock,"grid")).toBeNull();
  });

  it("does not turn previously hidden edited sample copy into a public caption",()=>{
    const {original,stock,cells}=fixture();
    cells[0].children![0]=photo("assets/first.webp");
    cells[0].children![1].props={sectionSample:"true",text:"Previously hidden adjustment"};
    expect(planLegacyGalleryUpgrade(original,stock,"grid")).toBeNull();
  });
});
