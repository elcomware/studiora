import { describe, expect, it } from "vitest";
import { readCopy, writeCopy } from "./canvasCopy";
import { getNode, type DNode, type Doc } from "./doc";
import { duplicatePage } from "./pageCopies";
import { inOriginal, showIn, shownIn, withLanguage, writtenIn } from "./sectionLanguages";
import { nodeFields, pageWords, readWord } from "./translations";

const group = (text: string, languages?: string[], translations?: DNode["translations"]): DNode =>
  ({ type: "group", ...(languages && { languages }), children: [{ type: "paragraph", props: { text }, ...(translations && { translations }) }] });
const doc = {
  schema: 30, revision: 1, meta: { name: "Harbour" }, tokens: {},
  site: { language: "en", locales: [{ tag: "fr", label: "Français", onPage: true }, { tag: "ar", label: "العربية", onPage: true, direction: "rtl" }, { tag: "de", label: "Deutsch" }] },
  pages: [{ id: "home", slug: "home", title: "Home", home: true, status: "publish", nodes: [
    group("Apply", [inOriginal]),
    group("Candidature", ["fr", "ar"], { ar: { words: { text: "قدّم" }, from: { text: "Candidature" } } }),
    group("Everyone"),
  ] }],
  templates: [{ id: "index", name: "Index", nodes: [{ type: "content" }] }],
} as unknown as Doc;
const texts = (tag: string) => pageWords(doc, doc.pages![0], tag).flatMap(({ path, original, state }) => path ? [[path, original, state]] : []);

describe("sections for some languages", () => {
  it("asks for no translation of what a language does not show or says itself", () => {
    expect(texts("fr")).toEqual([["page:home/2/0", "Everyone", "missing"]]);
    expect(texts("ar")).toEqual([["page:home/1/0", "Candidature", "ready"], ["page:home/2/0", "Everyone", "missing"]]);
    expect([writtenIn(doc.pages![0].nodes![1]), writtenIn(doc.pages![0].nodes![0]), shownIn(doc.pages![0].nodes![1], "FR"), shownIn(doc.pages![0].nodes![1], "")]).toEqual(["fr", "", true, false]);
  });

  it("writes a language's own section in place", () => {
    const next = writeCopy(doc, "home", "page:home/1/0", "text", { text: "Inscription", rich: "" }, "fr");
    expect(getNode(next, "page:home/1/0")!.props!.text).toBe("Inscription");
    expect(getNode(next, "page:home/1/0")!.translations!.fr).toBeUndefined();
    expect(readWord(next, "home", "page:home/1/0", "text", "ar")?.state).toBe("check");
    expect(readCopy(next, "home", "page:home/1/0", "text", "fr")?.text).toBe("Inscription");
  });

  it("keeps every word when the languages of a section change", () => {
    const wide = showIn(doc, "page:home/1", [inOriginal, "fr", "ar"], nodeFields);
    expect(getNode(wide, "page:home/1")).not.toHaveProperty("languages");
    expect(getNode(wide, "page:home/1/0")!.translations!.fr.words.text).toBe("Candidature");
    const arabic = showIn(doc, "page:home/1", ["ar"], nodeFields);
    expect(getNode(arabic, "page:home/1/0")!.props!.text).toBe("قدّم");
    expect(getNode(showIn(arabic, "page:home/1", ["ar", "fr"], nodeFields), "page:home/1/0")).toEqual(getNode(doc, "page:home/1/0"));
    expect(showIn(doc, "page:home/1", [], nodeFields)).toBe(doc);
  });

  it("gives a new language the page's own sections, and a separate version only its own", () => {
    expect(withLanguage(doc, "pt").pages![0].nodes!.map((node) => node.languages)).toEqual([[inOriginal, "pt"], ["fr", "ar"], undefined]);
    const copy = duplicatePage(doc, "home", "Start", "de")!;
    expect(copy.doc.pages!.find(({ id }) => id === copy.id)!.nodes).toEqual([{ ...group("Everyone") }]);
  });
});
