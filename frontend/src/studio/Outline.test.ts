import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { noOutlineFilter, PageOutline } from "./Outline";
import { outlineItems, outlineLanguages, sameOutlineItems } from "./outlineItems";
import NodeOutline from "./NodeOutline";
import type { Doc, Page } from "./doc";

const home: Page = {
  id: "home", title: "Home", slug: "home", status: "publish", home: true,
  nodes: [{ type: "group", children: [{ type: "heading", props: { text: "Welcome" } }] }],
};
const noop = () => {};
const renderPages = (pages: Page[], filter: Partial<typeof noOutlineFilter> = {}, site: Partial<Doc> = {}) => {
  const doc = { pages, ...site } as Doc;
  return renderToStaticMarkup(h(PageOutline, { items: outlineItems(doc), languages: outlineLanguages(doc, "en"),
    activeKey: "home", filter: { ...noOutlineFilter, ...filter }, onFilter: noop, onOpen: noop, onAdd: noop }));
};

it("distinguishes page role from publication status and handles no matches", () => {
  const pages = [home, { ...home, id: "contact", title: "Contact", home: false, status: "draft" as const }];
  const render = (filter: string) => renderPages(pages, { query: filter });
  expect(render("")).toContain('aria-current="page"');
  expect(render("")).toContain("Published");
  expect(render("")).toContain("Draft");
  expect(render(" contact ")).not.toContain("Published");
  expect(render("unknown")).toContain('role="status"');
  expect(render("unknown")).toContain("No pages match");
});

it("uses canvas paths, opens active ancestors and identifies the selected block", () => {
  const render = (selected: string) => renderToStaticMarkup(h(NodeOutline, {nodes:home.nodes, scope:"page:home", selected, onSelect:noop}));
  expect(render("page:home/0/0")).toMatch(/aria-current="true"[^>]*data-outline-path="page:home\/0\/0"/);
  expect(render("page:home/0/0")).toContain('aria-expanded="true"');
  expect(render("page:home/0/0")).toContain("Welcome");
});

it("renders optional node details on nested rows and leaves other rows uncluttered", () => {
  const markup = renderToStaticMarkup(h(NodeOutline, {
    nodes: home.nodes, scope: "page:home", selected: "page:home/0/0", onSelect: noop,
    renderNodeDetails: (node) => node.type === "heading" ? "Heading detail" : null,
  }));
  expect(markup.match(/class="outline-node-meta"/g)).toHaveLength(1);
  const match = markup.match(/data-outline-path="page:home\/0\/0"[^>]*aria-describedby="([^"]+)"[^>]*>/);
  expect(match).not.toBeNull();
  expect(markup).toContain(`</button><small aria-hidden="true" id="${match?.[1]}" class="outline-node-meta">Heading detail</small>`);
});

it("finds pages by a URL slug", () => {
  const p = { ...home, slug: "our-work" };
  const markup = renderPages([p], { query: "our-work" });
  expect(markup).toContain('aria-current="page"');
});

it("reveals only matching branches and preserves the original canvas path", () => {
  const nodes = [{ type: "group", children: [
    { type: "paragraph", props: { text: "Unrelated copy" } },
    { type: "heading", props: { text: "Bienvenue", anchor: "welcome" } },
  ] }];
  const markup = renderToStaticMarkup(h(NodeOutline, {
    nodes, scope: "page:home", selected: "", onSelect: noop, filter: "#welcome",
  }));
  expect(markup).toContain('data-outline-path="page:home/0/1"');
  expect(markup).not.toContain("Unrelated copy");
});

it("keeps page navigation stable on prose edits while noticing visible page metadata", () => {
  const home: Page = { id: "home", slug: "home", title: "Home", home: true, status: "publish", nodes: [] };
  const about: Page = { id: "about", slug: "about", title: "About", status: "draft", nodes: [] };
  const before = [home, about];
  const same = (a: Page[], b: Page[]) => sameOutlineItems(outlineItems({ pages: a } as Doc), outlineItems({ pages: b } as Doc));
  expect(same(before, [{ ...home, nodes: [{ type: "paragraph", props: { text: "Edited" } }] }, about])).toBe(true);
  expect(same(before, [home, { ...about, title: "About us" }])).toBe(false);
  expect(same(before, [home, { ...about, status: "publish" }])).toBe(false);
  expect(same(before, [about, home])).toBe(false);
});

const site: Partial<Doc> = {
  site: { language: "en", locales: [{ tag: "fr", label: "Français" }], storefront: { cart: "basket" } },
  parts: [
    { id: "header", name: "Header", area: "header", nodes: [{ type: "site-title" }] },
    { id: "header-fr", name: "En-tête", area: "header", nodes: [{ type: "site-title" }] },
    { id: "footer", name: "Footer", area: "footer", nodes: [{ type: "paragraph" }] },
    { id: "empty", name: "Empty", area: "general", nodes: [] },
  ],
  templates: [
    { id: "page", name: "Page", nodes: ["header", "content", "footer"].map((ref) => ref === "content" ? { type: "content" } : { type: "part", props: { ref } }) },
    { id: "page-fr", name: "Page FR", nodes: ["header-fr", "footer"].map((ref) => ({ type: "part", props: { ref } })) },
    { id: "single", name: "Post", nodes: [{ type: "content" }] },
  ],
};
const basket: Page = { id: "basket", slug: "basket", title: "Basket", status: "publish", nodes: [] };
const accueil: Page = { id: "home-fr", slug: "home-fr", title: "Accueil", status: "draft", language: "fr", translationOf: "home", template: "page-fr", nodes: [] };

it("names the type and language of every page, article layout and shared part", () => {
  const items = outlineItems({ pages: [home, basket, accueil], ...site } as Doc);
  expect(items.map(({ key, kind, languages }) => [key, kind, languages.join()])).toEqual([
    ["home", "page", "en"], ["basket", "shop", "en"], ["home-fr", "page", "fr"],
    ["template:single", "article", ""],
    ["part:header", "header", "en"], ["part:header-fr", "header", "fr"], ["part:footer", "footer", "en,fr"],
  ]);
  const markup = renderPages([home, basket, accueil], {}, site);
  for (const words of ["Home page", "Shop page", "Single article", "Français", "English"]) expect(markup).toContain(words);
});

it("shows a page and its versions in other languages as one row", () => {
  const pages = [home, basket, accueil];
  const shown = (filter: Partial<typeof noOutlineFilter>, list = pages) =>
    [...renderPages(list, { kind: "page", ...filter }, site).matchAll(/data-outline-page="([^"]+)"/g)].map((match) => match[1]);
  expect(shown({})).toEqual(["home"]);
  expect(renderPages(pages, { kind: "page" }, site)).toContain("Pages (1)");
  expect(renderPages(pages, { kind: "page" }, site)).toContain("<bdi>English, Français</bdi>");
  // Its name in the other language finds it, and a filter opens the version itself.
  expect(shown({ query: "accueil" })).toEqual(["home"]);
  expect(shown({ language: "fr" })).toEqual(["home-fr"]);
  expect(shown({ language: "en" })).toEqual(["home"]);
  // The row stays marked while a version is open, and a version without its page keeps a row.
  const open = renderToStaticMarkup(h(PageOutline, { items: outlineItems({ pages, ...site } as Doc), languages: outlineLanguages({ pages, ...site } as Doc, "en"),
    activeKey: "home-fr", filter: noOutlineFilter, onFilter: noop, onOpen: noop, onAdd: noop }));
  expect(open).toMatch(/aria-current="page"[^>]*data-outline-page="home"/);
  expect(shown({}, [basket, accueil])).toEqual(["home-fr"]);
  expect(sameOutlineItems(outlineItems({ pages, ...site } as Doc), outlineItems({ pages: [home, basket, { ...accueil, translationOf: undefined }], ...site } as Doc))).toBe(false);
});

it("filters by type and language, and ignores a filter that no longer exists", () => {
  const pages = [home, basket, accueil];
  const shown = (filter: Partial<typeof noOutlineFilter>, options = site) =>
    [...renderPages(pages, filter, options).matchAll(/data-outline-page="([^"]+)"/g)].map((match) => match[1]);
  expect(shown({ kind: "shop" })).toEqual(["basket"]);
  expect(shown({ language: "fr" })).toEqual(["home-fr", "template:single", "part:header-fr", "part:footer"]);
  expect(shown({ kind: "header", language: "en" })).toEqual(["part:header"]);
  expect(shown({ kind: "article", language: "de" }, {})).toEqual(["home", "basket"]);
  expect(renderPages(pages, { kind: "shop", language: "fr" }, site)).toContain("Clear filters");
});
