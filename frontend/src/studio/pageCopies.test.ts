import { describe, expect, it } from "vitest";
import simpleJSON from "../../../starters/designs/simple.json?raw";
import { partRefs, templateFor, type Doc } from "./doc";
import { duplicatePage, missingLanguages, ownRegions, sharesRegions } from "./pageCopies";

function fixture(): Doc {
  const doc = JSON.parse(simpleJSON) as Doc;
  doc.site = { ...doc.site, locales: [{ tag: "fr", label: "Français" }, { tag: "ar", label: "العربية", direction: "rtl" }] };
  return doc;
}
const page = (doc: Doc, id: string) => doc.pages!.find((item) => item.id === id)!;

describe("page copies", () => {
  it("copies a page as a draft beside it, without a second home", () => {
    const doc = fixture(), home = doc.pages!.find((item) => item.home)!;
    const first = duplicatePage(doc, home.id, "Home copy")!;
    const copy = page(first.doc, first.id);
    expect(copy).toMatchObject({ title: "Home copy", status: "draft", nodes: home.nodes });
    expect(copy.home).toBeUndefined();
    expect(first.doc.pages!.findIndex((item) => item.id === first.id)).toBe(doc.pages!.indexOf(home) + 1);
    const second = duplicatePage(first.doc, first.id, "Again")!;
    expect(new Set(second.doc.pages!.map((item) => item.slug)).size).toBe(second.doc.pages!.length);
  });

  it("makes one version per language and reuses that language's layout", () => {
    let doc = fixture();
    const about = duplicatePage(doc, "about", "About", "fr")!;
    expect(page(about.doc, about.id)).toMatchObject({ language: "fr", translationOf: "about" });
    expect(missingLanguages(about.doc, page(about.doc, "about")).map(({ tag }) => tag)).toEqual(["ar"]);
    expect(missingLanguages(about.doc, page(about.doc, about.id))).toEqual([]);
    expect(duplicatePage(about.doc, "about", "About", "fr")).toBeNull();
    doc = ownRegions(about.doc, about.id, "French layout")!;
    const contact = duplicatePage(doc, "contact", "Contact", "fr")!;
    expect(page(contact.doc, contact.id).template).toBe(page(doc, about.id).template);
  });

  it("mirrors sides only for a language that reads the other way", () => {
    const doc = fixture();
    page(doc, "about").nodes = [{ type: "group", children: [{ type: "heading", props: { text: "About", textAlign: "left" } }] }];
    const align = (language: string) => {
      const made = duplicatePage(doc, "about", "About", language)!;
      return page(made.doc, made.id).nodes![0].children![0].props!.textAlign;
    };
    expect([align(""), align("fr"), align("ar")]).toEqual(["left", "left", "right"]);
  });

  it("gives a page its own header and footer and leaves the others alone", () => {
    const doc = fixture(), next = ownRegions(doc, "about", "About layout")!;
    const own = partRefs(templateFor(next, page(next, "about"))!.nodes);
    const shared = partRefs(templateFor(next, page(next, "contact"))!.nodes);
    expect(own.filter((ref) => shared.includes(ref))).toEqual([]);
    expect(templateFor(next, page(next, "contact"))).toEqual(templateFor(doc, page(doc, "contact")));
    expect(next.parts!.slice(0, doc.parts!.length)).toEqual(doc.parts);
    expect(sharesRegions(next, page(next, "about"))).toBe(false);
    expect(ownRegions(next, "about", "Again")).toBeNull();
  });
});
