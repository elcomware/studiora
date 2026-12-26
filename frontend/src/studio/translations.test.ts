import { describe, expect, it } from "vitest";
import { canAddLanguage, describeLanguage, keepWord, languageFont, languagesOn, nodeFields, pageWords, readWord, writeWord } from "./translations";
import { readCopy, writeCopy } from "./canvasCopy";
import { canvasPayload } from "./canvasDraft";
import { duplicatePage, missingLanguages } from "./pageCopies";
import { getNode, setProp, type Doc } from "./doc";

import { tokenUses } from "./tokenUses";
const doc = {
  schema: 28, revision: 1, meta: { name: "Harbour", version: "1", description: "By the sea", author: "" }, tokens: {},
  site: { language: "en", locales: [{ tag: "fr", label: "Français", onPage: true }, { tag: "de", label: "Deutsch" }] },
  pages: [
    { id: "home", slug: "home", title: "Home", home: true, status: "publish", nodes: [
      { type: "heading", props: { text: "Fresh fish", rich: "<strong>Fresh</strong> fish" } },
      { type: "group", children: [{ type: "image", props: { src: "a.jpg", alt: "A boat" } }] },
    ] },
    { id: "visit", slug: "visit", title: "Visit", status: "publish", nodes: [] },
  ],
  parts: [{ id: "header", name: "Header", area: "header", nodes: [{ type: "menu", props: { menu: "main" } }] }],
  templates: [{ id: "index", name: "Index", nodes: [{ type: "part", props: { ref: "header" } }, { type: "content" }] }],
  menus: [{ id: "main", name: "Main", items: [{ label: "Visit", page: "visit", panel: { title: "Plan" }, items: [{ label: "Hours", url: "/hours" }] }] }],
} as unknown as Doc;
const home = doc.pages![0];
const states = (next: Doc) => pageWords(next, next.pages![0], "fr").map(({ field, state }) => [field, state]);

describe("one page in several languages", () => {
  it("lists every text of a page, its header and its menu", () => {
    expect(pageWords(doc, home, "fr").map(({ path, field, original }) => [path, field, original])).toEqual([
      ["", "page:title", "Home"],
      ["part:header/0", "menu:main/0:label", "Visit"], ["part:header/0", "menu:main/0:panel.title", "Plan"], ["part:header/0", "menu:main/0/0:label", "Hours"],
      ["page:home/0", "text", "Fresh fish"], ["page:home/1/0", "alt", "A boat"],
    ]);
    expect(nodeFields({ type: "heading", props: { text: " " } })).toEqual([]);
  });

  it("writes beside the original, and asks for another look when that changes", () => {
    const french = writeCopy(doc, "home", "page:home/0", "text", { text: "Poisson frais", rich: "Poisson <em>frais</em>" }, "fr");
    expect(getNode(french, "page:home/0")).toEqual({ type: "heading", props: home.nodes![0].props,
      translations: { fr: { words: { text: "Poisson frais", rich: "Poisson <em>frais</em>" }, from: { text: "Fresh fish" } } } });
    expect(readCopy(french, "home", "page:home/0", "text", "fr")).toMatchObject({ text: "Poisson frais", formatted: true });
    expect(readCopy(french, "home", "page:home/0", "text")?.text).toBe("Fresh fish");
    expect(states(french)).toContainEqual(["text", "ready"]);

    const changed = setProp(french, "page:home/0", "text", "Fresh crab");
    expect(states(changed)).toContainEqual(["text", "check"]);
    expect(readWord(changed, "home", "page:home/0", "text", "fr")).toMatchObject({ from: "Fresh fish", original: "Fresh crab" });
    const kept = keepWord(changed, "home", "page:home/0", "text", "fr");
    expect(states(kept)).toContainEqual(["text", "ready"]);
    expect(readCopy(kept, "home", "page:home/0", "text", "fr")?.rich).toBe("Poisson <em>frais</em>");

    expect(getNode(writeWord(kept, "home", "page:home/0", "text", "fr", { text: "" }), "page:home/0")).not.toHaveProperty("translations");
  });

  it("shows the original until a text is translated, and changes nothing by looking", () => {
    const shown = readCopy(doc, "home", "page:home/0", "text", "fr")!;
    expect(shown).toMatchObject({ text: "Fresh fish", rich: "<strong>Fresh</strong> fish" });
    expect(writeCopy(doc, "home", "page:home/0", "text", shown, "fr")).toBe(doc);
    expect(getNode(keepWord(doc, "home", "page:home/0", "text", "fr"), "page:home/0")!.translations!.fr.words).toEqual({ text: "Fresh fish", rich: "<strong>Fresh</strong> fish" });
  });

  it("keeps words that are not finished for another look", () => {
    expect(readWord(doc, "home", "page:home/0", "text", "fr")?.styled).toBe("<strong>Fresh</strong> fish");
    const begun = writeWord(doc, "home", "page:home/0", "text", "fr", { text: "Fresh fish, 9 €", from: "" });
    expect(readWord(begun, "home", "page:home/0", "text", "fr")).toMatchObject({ state: "check", from: "" });
    expect(readWord(keepWord(begun, "home", "page:home/0", "text", "fr"), "home", "page:home/0", "text", "fr")).toMatchObject({ state: "ready", text: "Fresh fish, 9 €" });
  });

  it("translates menus and the page title, but not the name of the site", () => {
    const menu = writeCopy(doc, "home", "", "menu:main/0:panel.title", { text: "Préparer", rich: "" }, "fr");
    expect(menu.menus![0].items![0]).toMatchObject({ panel: { title: "Plan" }, translations: { fr: { words: { "panel.title": "Préparer" } } } });
    const title = writeCopy(doc, "home", "", "page:title", { text: "Accueil", rich: "" }, "fr");
    expect(title.pages![0]).toMatchObject({ title: "Home", translations: { fr: { words: { title: "Accueil" } } } });
    expect(readCopy(doc, "home", "", "site:title", "fr")).toBeUndefined();
  });

  it("holds two languages on a page and leaves separate versions alone", () => {
    expect(canAddLanguage(doc)).toBe(false);
    expect(canAddLanguage(doc, ["languages"])).toBe(true);
    expect(canAddLanguage({ ...doc, site: { language: "en", locales: [{ tag: "de", label: "Deutsch" }] } })).toBe(true);
    expect(missingLanguages(doc, home).map(({ tag }) => tag)).toEqual(["de"]);
    const apart = { ...doc, pages: [...doc.pages!, { id: "accueil", slug: "accueil", title: "Accueil", status: "draft", language: "fr", translationOf: "home", nodes: [] }] } as Doc;
    expect(languagesOn(apart, apart.pages![0])).toEqual([]);
    expect(languagesOn(apart, apart.pages![1]).map(({ tag }) => tag)).toEqual(["fr"]);
    expect(languagesOn(apart, apart.pages![2])).toEqual([]);
  });

  it("copies a page with its translations but not their addresses", () => {
    let next = writeWord(doc, "visit", "", "page:slug", "fr", { text: "visiter" });
    next = writeWord(next, "visit", "", "page:title", "fr", { text: "Visiter" });
    const copy = duplicatePage(next, "visit", "Visit copy")!;
    expect(copy.doc.pages![2].translations!.fr.words).toEqual({ title: "Visiter" });
  });

  it("asks the canvas for a language only when one is chosen", () => {
    expect(canvasPayload({ design: doc, pageId: "home", view: "" })).not.toHaveProperty("language");
    expect(canvasPayload({ design: doc, pageId: "home", view: "", language: "fr" }).language).toBe("fr");
  });

  it("names a language in its own words", () => {
    expect(describeLanguage("fr")).toEqual({ label: "Français", direction: "ltr" });
    expect(describeLanguage("ar").direction).toBe("rtl");
    expect(describeLanguage("not a tag").label).toBe("");
  });
});

it("a language's font goes with its heading spacing", () => {
  const arabic = { tag: "ar", label: "العربية", onPage: true };
  const own = languageFont(arabic, "arabic", "1.25");
  expect(own).toEqual({ ...arabic, font: "arabic", headingLineHeight: "1.25" });
  expect(languageFont(own, "other").headingLineHeight).toBe("1.25");
  expect(languageFont(own, "arabic", "")).toEqual({ ...arabic, font: "arabic" });
  expect(languageFont(own)).toEqual(arabic);
  expect(tokenUses({ tokens: { base: {} }, site: { locales: [own] } } as unknown as Doc, "fonts", "arabic")).toBe(1);
});
