import glyphs from "../../../internal/domain/design/icons.json";
import simpleJSON from "../../../starters/designs/simple.json?raw";
import vocabularyGo from "../../../internal/domain/design/vocabulary.go?raw";
import samplesGo from "../../../internal/domain/design/samples.go?raw";
import { addSidebar, canAddSidebar, copyPageLayout } from "./doc";
import { setStorefrontLayout } from "./storefrontSettings";
import { setStyleToken, tokenSlug } from "./tokenTools";
import { tokenUses } from "./tokenUses";
import { describe, expect, it } from "vitest";
import { columnInsertionMode, insertAdjacentColumn } from "./adjacentColumns";
import { ready } from "./ready";
import {
  addPostTemplates,
  firstSamplePost,
  postPreviewPath,
  previewPosts,
  updatePart,
  updateSite,
  tableAt,
  insertTableRow,
  insertTableColumn,
  removeTableRow,
  removeTableColumn,
  addPage,
  duplicate,
  findFirst,
  getNode,
  insert,
  insertable,
  insertNear,
  issuesAt,
  move,
  parentOf,
  parsePath,
  previewPath,
  remove,
  removePage,
  setColor,
  setProp,
  spec,
  updateTokens,
  specs,
  socialServices,
  updatePage,
  makeRow,
  setRowLayout,
  layoutOf,
  rowOf,
  togglePageTitle,
  pageTitleOf,
  applyPartPreset,
  presetOf,
  headerPresets,
  footerPresets,
  type DNode,
  type Doc,
  applyMenuPreset,
  areaRow,
  placeSlideshow,
  menuPresetOf,
  menuPresets,
  slugify,
} from "./doc";

// The real starter, so these tests break if the format drifts.
const simple = (): Doc => JSON.parse(simpleJSON);

describe("search and sharing settings", () => {
  it("keeps search metadata separate from the visible page title and drops empty overrides", () => {
    const original = simple();
    const updated = updatePage(original, "about", { seo: { title: "Search title", noIndex: true } });
    const page = updated.pages!.find((p) => p.id === "about")!;
    expect(page.title).toBe("About");
    expect(page.seo).toEqual({ title: "Search title", noIndex: true });
    expect(
      updatePage(updated, "about", { seo: { title: "", noIndex: false } }).pages!.find((p) => p.id === "about")!.seo,
    ).toBeUndefined();
    const updatedSite = updateSite(original, { language: "fr", seo: { baseUrl: "https://example.test/shop/" } });
    expect(updateSite(updatedSite, { seo: { baseUrl: "" } }).site).toEqual({ language: "fr" });
  });
});

describe("paths", () => {
  it("parses and rejects", () => {
    expect(parsePath("page:home/0/2")).toEqual({ scope: "page", id: "home", indexes: [0, 2] });
    expect(parsePath("template:front-page")).toEqual({ scope: "template", id: "front-page", indexes: [] });
    expect(parsePath("menu:main/0")).toBeNull();
    expect(parsePath("page:home/x")).toBeNull();
    expect(parsePath("page:home/-1")).toBeNull();
  });
  it("finds nodes", () => {
    const d = simple();
    expect(getNode(d, "part:header/0")?.type).toBe(d.parts![0].nodes![0].type);
    expect(getNode(d, "page:home/99")).toBeUndefined();
    expect(getNode(d, "page:nope/0")).toBeUndefined();
  });
});

describe("edits are immutable", () => {
  it("setProp sets and clears", () => {
    const d = simple();
    const p = "page:about/0";
    const next = setProp(d, p, "text", "Hello");
    expect(getNode(next, p)?.props?.text).toBe("Hello");
    expect(getNode(d, p)?.props?.text).not.toBe("Hello");
    expect(getNode(setProp(next, p, "align", ""), p)?.props).not.toHaveProperty("align");
  });

  it("insert, move, remove", () => {
    const d = simple();
    const before = d.pages!.find((p) => p.id === "about")!.nodes!.length;
    const r = insert(d, "page:about", spec("heading")!.make(d), 0)!;
    expect(r.path).toBe("page:about/0");
    expect(getNode(r.doc, r.path)?.type).toBe("heading");
    const m = move(r.doc, r.path, 1);
    expect(m.path).toBe("page:about/1");
    expect(getNode(m.doc, m.path)?.type).toBe("heading");
    expect(move(m.doc, "page:about/0", -1).path).toBe("page:about/0"); // edge: no-op
    const gone = remove(m.doc, m.path);
    expect(gone.pages!.find((p) => p.id === "about")!.nodes!.length).toBe(before);
  });

  it("refuses children in leaves and non-columns in columns", () => {
    const d = simple();
    const leaf = insert(d, "page:about", spec("paragraph")!.make(d), 0)!;
    expect(insert(leaf.doc, leaf.path, spec("heading")!.make(d))).toBeNull();
    const cols = insert(d, "page:about", spec("columns")!.make(d), 0)!;
    expect(insert(cols.doc, cols.path, spec("heading")!.make(d))).toBeNull();
    expect(insert(cols.doc, cols.path, spec("column")!.make(d))?.path).toBe(cols.path + "/2");
  });
});

describe("pages", () => {
  it("adds with unique id and slug, as draft", () => {
    const d = simple();
    const a = addPage(d, "About");
    expect(a.id).toBe("about-2");
    const page = a.doc.pages!.find((p) => p.id === a.id)!;
    expect(page.slug).toBe("about-2");
    expect(page.status).toBe("draft");
    expect(previewPath(page)).toBe("about-2/");
    expect(previewPath(d.pages!.find((p) => p.home)!)).toBe("");
  });

  it("removing a page unlinks menus and buttons; home cannot go", () => {
    const d = simple();
    const home = d.pages!.find((p) => p.home)!;
    expect(removePage(d, home.id)).toBe(d);
    const linked = insert(d, "page:home", { type: "button", props: { text: "Go", page: "about" } }, 0)!;
    const next = removePage(linked.doc, "about");
    expect(next.pages!.some((p) => p.id === "about")).toBe(false);
    const items = JSON.stringify(next.menus);
    expect(items).not.toContain('"about"');
    expect(getNode(next, "page:home/0")?.props).toEqual({ text: "Go", url: "/" });
  });

  it("keeps the contact form when removing its privacy page", () => {
    const d = simple();
    const contact = insert(d, "page:home", { type: "contact-form", props: { privacyPage: "about", nameLabel: "Your name" } }, 0)!;
    const next = removePage(contact.doc, "about");
    expect(getNode(next, contact.path)?.props).toEqual({ nameLabel: "Your name" });
    expect(getNode(contact.doc, contact.path)?.props?.privacyPage).toBe("about");
  });

  it("preserves the translated page when deleting its primary page", () => {
    const added = addPage(simple(), "À propos");
    const linked = updatePage(added.doc, added.id, { language: "fr", translationOf: "about" });
    const result = removePage(linked, "about");
    expect(result.pages!.find((p) => p.id === added.id)).toMatchObject({ language: "fr", title: "À propos" });
    expect(result.pages!.find((p) => p.id === added.id)?.translationOf).toBeUndefined();
  });

  it("offers the visitor language switcher only in a multilingual project", () => {
    const d = simple();
    expect(insertable(d, "part").map((x) => x.type)).not.toContain("language-switcher");
    expect(insertable({ ...d, site: { locales: [{ tag: "fr", label: "Français" }] } }, "part").map((x) => x.type))
      .toContain("language-switcher");
  });

  it("updates fields", () => {
    expect(updatePage(simple(), "about", { title: "Our story" }).pages!.find((p) => p.id === "about")!.title).toBe("Our story");
  });
});

describe("storefront layout assignments", () => {
  it("assigns a real template, rejects missing layouts and restores the default on clearing", () => {
    const source = simple();
    const changed = setStorefrontLayout(source, "catalog", "page");
    expect(source.site).toBeUndefined();
    expect(changed.site?.storefront).toEqual({ catalog: "page" });
    expect(setStorefrontLayout(changed, "cart", "not-a-template")).toBe(changed);
    expect(setStorefrontLayout(changed, "catalog", "").site).toBeUndefined();
  });
});

describe("vocabulary", () => {
  it("matches the Go vocabulary", () => {
    const goTypes = [...vocabularyGo.matchAll(/NodeType = "([a-z-]+)"/g)].map((m) => m[1]);
    expect(specs.map((s) => s.type).sort()).toEqual(goTypes.sort());
  });
  it("never offers pending node types, nor a child outside its parent", () => {
    const d = simple();
    // Only S6b's and S7's nodes may be pending, each only while its ready
    // switch is off. (Replaces "none pending", which held from S4 until
    // S6b's schema.)
    const s7Types = [
      "post-list",
      "post-title",
      "post-date",
      "post-author",
      "post-excerpt",
      "post-image",
      "post-categories",
      "post-read-more",
      "pagination",
      "breadcrumbs",
    ];
    const want = [...(ready.s7 ? [] : s7Types), ...(ready.s6b ? [] : ["map", "embed"])];
    expect(
      specs
        .filter((s) => s.pending)
        .map((s) => s.type)
        .sort(),
    ).toEqual(want.sort());
    for (const s of specs) if (s.pending) expect(s.pending, s.type).toBe(s7Types.includes(s.type) ? "R19 · S7" : "R21 · S6b");
    for (const scope of ["page", "part", "template"] as const)
      for (const t of insertable(d, scope)) expect(t.pending, t.type).toBeUndefined();
    const children = specs.filter((s) => s.parent).map((s) => s.type);
    expect(children).toEqual(expect.arrayContaining(["social-link", "slide", "list-item"]));
    for (const scope of ["page", "part", "template"] as const)
      for (const t of insertable(d, scope).map((s) => s.type)) expect(children).not.toContain(t);
    // Widget areas belong to templates and parts, never to a page.
    expect(insertable(d, "page").map((s) => s.type)).not.toContain("area");
    expect(insertable(d, "part").map((s) => s.type)).toContain("area");
    expect(insertable(d, "page", "slideshow").map((s) => s.type)).toEqual(["slide"]);
    expect(insertable(d, "part", "social-links").every((s) => s.type === "social-link")).toBe(true);
    const social = insert(d, "part:header/0", spec("social-links")!.make(d))!;
    expect(insert(social.doc, social.path, spec("heading")!.make(d))).toBeNull();
    expect(insert(social.doc, social.path, spec("social-link")!.make(d))?.path).toBe(`${social.path}/1`);
  });
  it("offers a portable icon by default and mirrors the Go social services", () => {
    expect(spec("icon")?.make(simple()).props?.name).toBe("star");
    expect(Object.keys(glyphs)).toContain("star");
    const goServices = /SocialServices = \[\]string\{([^}]*)\}/
      .exec(vocabularyGo)![1]
      .match(/"([a-z]+)"/g)!
      .map((q) => q.slice(1, -1));
    expect(socialServices).toEqual(goServices);
  });
  it("offers template-only nodes only in templates", () => {
    const d = simple();
    expect(insertable(d, "page").some((s) => s.templateOnly)).toBe(false);
    expect(insertable(d, "template").some((s) => s.type === "content")).toBe(true);
    expect(insertable(d, "page", "columns").map((s) => s.type)).toEqual(["column"]);
  });
  it("every spec makes a node of its own type", () => {
    const d = simple();
    for (const s of specs) expect(s.make(d).type).toBe(s.type);
  });
});

it("issuesAt includes descendants only", () => {
  const issues = [{ path: "page:home/0" }, { path: "page:home/0/1" }, { path: "page:home/10" }];
  expect(issuesAt(issues, "page:home/0").length).toBe(2);
});

it("setColor", () => {
  expect(setColor(simple(), "accent", "#000000").tokens.colors!.find((c) => c.slug === "accent")!.value).toBe("#000000");
});

describe("ribbon helpers", () => {
  it("parentOf, findFirst and duplicate", () => {
    const d = simple();
    expect(parentOf("page:home/0/1/0")).toBe("page:home/0/1");
    expect(parentOf("page:home/0")).toBe("page:home");
    expect(findFirst(d, "part:header", "menu")).toBe("part:header/0/1");
    expect(findFirst(d, "part:header", "image")).toBe("");
    expect(findFirst(d, "part:nope", "menu")).toBe("");
    const r = duplicate(d, "page:home/0/0/0")!;
    expect(r.path).toBe("page:home/0/0/1");
    expect(getNode(r.doc, r.path)).toEqual(getNode(d, "page:home/0/0/0"));
    expect(getNode(r.doc, "page:home/0/0/2")).toEqual(getNode(d, "page:home/0/0/1"));
    expect(duplicate(d, "page:home/9")).toBeNull();
  });

  it("insertNear follows the selection and the vocabulary", () => {
    const d = simple();
    const h = spec("heading")!.make(d);
    // Nothing selected: end of the page.
    expect(insertNear(d, "", "page:about", h)!.path).toBe("page:about/1");
    // A leaf: right after it.
    expect(insertNear(d, "page:home/0/0/0", "page:home", h)!.path).toBe("page:home/0/0/1");
    // A container that may hold it: inside, at the end.
    expect(insertNear(d, "page:home/0/0", "page:home", h)!.path).toBe("page:home/0/0/2");
    // Columns hold only columns: a heading goes after the columns.
    expect(insertNear(d, "page:home/0", "page:home", h)!.path).toBe("page:home/1");
    // A column goes inside columns.
    expect(insertNear(d, "page:home/0", "page:home", spec("column")!.make(d))!.path).toBe("page:home/0/2");
  });
});

describe("tokens", () => {
  it("updateTokens edits a copy", () => {
    const d = simple();
    const next = updateTokens(d, (t) => {
      t.contentWidth = "700px";
    });
    expect(next.tokens.contentWidth).toBe("700px");
    expect(d.tokens.contentWidth).not.toBe("700px");
  });

  it("tokenSlug follows the validator's slug rule", () => {
    expect(tokenSlug("Brand Blue", [])).toBe("brand-blue");
    expect(tokenSlug("Brand Blue", ["brand-blue"])).toBe("brand-blue-2");
    expect(tokenSlug("2nd accent", [])).toMatch(/^[a-z][a-z0-9-]*$/);
    expect(tokenSlug("!!!", [])).toMatch(/^[a-z][a-z0-9-]*$/);
  });

  it("tokenUses finds the base style and node props", () => {
    const d = simple();
    const bg = d.tokens.base.background;
    expect(tokenUses(d, "colors", bg)).toBeGreaterThan(0);
    expect(tokenUses(d, "colors", "no-such-colour")).toBe(0);
    expect(tokenUses(d, "fonts", d.tokens.base.font)).toBeGreaterThan(0);
    const withProp = setProp(d, "page:about/0", "fontSize@tablet", "zz-size");
    expect(tokenUses(withProp, "fontSizes", "zz-size")).toBe(1);
  });

  it("counts a colour token used only by a list marker", () => {
    const d = simple();
    const selection = insert(d, "page:home", { type: "list", props: { markerColor: "accent" }, children: [
      { type: "list-item", props: { text: "Keep my marker colour" } },
    ] })!;
    expect(tokenUses(selection.doc, "colors", "accent")).toBe(tokenUses(d, "colors", "accent") + 1);
  });

  it("tokenUses counts spacing words, the page body and element defaults", () => {
    let d = setProp(simple(), "page:about/0", "padding@desktop", "md 2rem");
    d = setStyleToken(d, "body", "margin", "0 md");
    d = setStyleToken(d, "element:button", "color", d.tokens.base.text);
    expect(tokenUses(d, "spacing", "md")).toBe(2);
    expect(tokenUses(d, "spacing", "m")).toBe(0);
    d = setProp(setProp(d, "page:about/0", "paddingX", "md"), "page:about/0", "marginLeft@mobile", "md");
    expect(tokenUses(d, "spacing", "md")).toBe(4);
    expect(tokenUses(d, "colors", d.tokens.base.text)).toBeGreaterThan(tokenUses(simple(), "colors", d.tokens.base.text));
  });

  it("setStyleToken drops empty maps", () => {
    const plain = simple();
    delete plain.tokens.elements;
    let d = setStyleToken(plain, "element:link:hover", "color", "x");
    expect(d.tokens.elements).toEqual({ "link:hover": { color: "x" } });
    d = setStyleToken(d, "element:link:hover", "color", "");
    expect(d.tokens.elements).toBeUndefined();
    d = setStyleToken(setStyleToken(d, "body", "backgroundSize", "cover"), "body", "backgroundSize", "");
    expect(d.tokens.body).toBeUndefined();
  });
});

describe("page template", () => {
  it("sets and clears a page's template", () => {
    const d = simple();
    const set = updatePage(d, "about", { template: "index" });
    expect(set.pages!.find((p) => p.id === "about")!.template).toBe("index");
    const cleared = updatePage(set, "about", { template: "" });
    expect(cleared.pages!.find((p) => p.id === "about")).not.toHaveProperty("template");
  });
});

describe("rows and cells (R6)", () => {
  it("adds a row, changes its cells and keeps every element", () => {
    const d = simple();
    const r = insert(d, "page:about", makeRow("3"))!;
    expect(layoutOf(getNode(r.doc, r.path)!)).toBe("3");
    expect(rowOf(r.doc, `${r.path}/2/0`)).toBe(r.path);
    const two = setRowLayout(r.doc, r.path, "67-33");
    const row = getNode(two, r.path)!;
    expect(layoutOf(row)).toBe("67-33");
    expect(row.children!.map((c) => c.props?.width)).toEqual(["66.66%", "33.33%"]);
    // The third cell's paragraph moved into the last cell kept.
    expect(row.children![1].children!.map((n) => n.props?.text)).toEqual(["Cell 2", "Cell 3"]);
    const four = getNode(setRowLayout(two, r.path, "4"), r.path)!;
    expect(four.children!.map((c) => c.props)).toEqual([undefined, undefined, undefined, undefined]);
    expect(four.children![3].children).toEqual([]);
    // Only rows change; the original document is untouched.
    expect(setRowLayout(r.doc, "page:about/0", "2")).toBe(r.doc);
    expect(getNode(r.doc, r.path)!.children).toHaveLength(3);
  });
});

describe("contextual column insertion", () => {
  const rowWith = (widths: string[]) => insert(simple(), "page:about", {
    type: "columns",
    props: { columnSeparator: "true" },
    children: widths.map((width, i) => ({
      type: "column",
      props: { ...(width ? { width } : {}), anchor: `column-${i}` },
      children: [{ type: "paragraph", props: { text: `Original ${i}` } }],
    })),
  })!;

  it.each([[0, "before", 0], [1, "after", 2], [2, "after", 3]] as const)(
    "adds one empty cell beside existing cell %i without moving anything else",
    (cell, side, destination) => {
      const r = rowWith(["", "", ""]);
      const before = getNode(r.doc, r.path)!;
      const selection = `${r.path}/${cell}/0`;
      expect(columnInsertionMode(r.doc, selection)).toBe("equal");
      const result = insertAdjacentColumn(r.doc, selection, side)!;
      expect(result.path).toBe(`${r.path}/${destination}`);
      const row = getNode(result.doc, r.path)!;
      expect(row.props).toEqual(before.props);
      expect(row.children).toHaveLength(4);
      expect(row.children![destination]).toEqual({ type: "column", children: [] });
      expect(row.children!.filter((_, i) => i !== destination)).toEqual(before.children);
      expect(before.children).toHaveLength(3);
    },
  );

  it("shares only the selected authored percentage after an explicit width choice", () => {
    const r = rowWith(["66.66%", "33.33%"]);
    const selected = `${r.path}/1`;
    expect(columnInsertionMode(r.doc, selected)).toBe("split");
    expect(insertAdjacentColumn(r.doc, selected, "before")).toBeNull();
    const result = insertAdjacentColumn(r.doc, selected, "before", "split")!;
    const row = getNode(result.doc, r.path)!;
    expect(row.children!.map((cell) => cell.props?.width)).toEqual(["66.66%", "16.665%", "16.665%"]);
    expect(row.children![1]).toEqual({ type: "column", props: { width: "16.665%" }, children: [] });
    expect(row.children![2].props?.anchor).toBe("column-1");
    expect(row.children![2].children).toEqual([{ type: "paragraph", props: { text: "Original 1" } }]);
    expect(getNode(r.doc, selected)?.props?.width).toBe("33.33%");
  });

  it("allocates the odd thousandth to the original cell", () => {
    const r = rowWith(["50.003%", "49.997%"]);
    const result = insertAdjacentColumn(r.doc, `${r.path}/0`, "after", "split")!;
    expect(getNode(result.doc, r.path)?.children?.map((c) => c.props?.width))
      .toEqual(["25.002%", "25.001%", "49.997%"]);
  });

  it("preserves fixed and automatic sizing unless an explicit equalize action replaces the width props", () => {
    const r = rowWith(["240px", "", "50%"]);
    const selected = `${r.path}/1`;
    expect(columnInsertionMode(r.doc, selected)).toBe("custom");
    expect(insertAdjacentColumn(r.doc, selected, "after")).toBeNull();
    expect(insertAdjacentColumn(r.doc, selected, "after", "split")).toBeNull();
    const result = insertAdjacentColumn(r.doc, selected, "after", "equalize")!;
    const children = getNode(result.doc, r.path)!.children!;
    expect(children.map((c) => c.props?.width)).toEqual([undefined, undefined, undefined, undefined]);
    expect(children.map((c) => c.props?.anchor)).toEqual(["column-0", "column-1", undefined, "column-2"]);
    expect(children.map((c) => c.children?.[0]?.props?.text)).toEqual(["Original 0", "Original 1", undefined, "Original 2"]);
    expect(getNode(r.doc, `${r.path}/0`)?.props?.width).toBe("240px");
  });

  it("cannot split a zero-sized share or exceed twelve cells", () => {
    const narrow = rowWith(["99.999%", "0.001%"]);
    expect(columnInsertionMode(narrow.doc, `${narrow.path}/1`)).toBe("custom");
    expect(insertAdjacentColumn(narrow.doc, `${narrow.path}/1`, "after", "split")).toBeNull();
    const r = rowWith(Array.from({ length: 11 }, () => ""));
    const at = `${r.path}/10`;
    const result = insertAdjacentColumn(r.doc, at, "after")!;
    expect(result.path).toBe(`${r.path}/11`);
    expect(columnInsertionMode(result.doc, result.path)).toBe("limit");
    expect(insertAdjacentColumn(result.doc, result.path, "after", "equalize")).toBeNull();
  });

  it("does not fall back to a nearby column for an invalid path or malformed row", () => {
    const r = rowWith(["", ""]);
    expect(columnInsertionMode(r.doc, r.path)).toBe("unavailable");
    expect(columnInsertionMode(r.doc, `${r.path}/1/99`)).toBe("unavailable");
    expect(columnInsertionMode(r.doc, `${r.path}/`)).toBe("unavailable");
    const malformed = insert(simple(), "page:about", {
      type: "columns",
      children: [{ type: "column" }, { type: "paragraph", props: { text: "Do not move" } }],
    })!;
    expect(insertAdjacentColumn(malformed.doc, `${malformed.path}/0`, "after")).toBeNull();
  });
});

describe("page title (R6)", () => {
  it("hides the page title, then shows it again above the content slot", () => {
    const d = simple();
    const was = pageTitleOf(d, "page");
    expect(getNode(d, was)?.type).toBe("page-title");
    const off = togglePageTitle(d, "page")!;
    expect(pageTitleOf(off.doc, "page")).toBe("");
    const content = findFirst(off.doc, "template:page", "content");
    const on = togglePageTitle(off.doc, "page")!;
    expect(getNode(on.doc, on.path)?.type).toBe("page-title");
    expect(parentOf(on.path)).toBe(parentOf(content));
    // The title sits right before the content slot, which moved down one.
    expect(findFirst(on.doc, "template:page", "content")).toBe(`${parentOf(content)}/${Number(content.split("/").pop()) + 1}`);
    expect(togglePageTitle(d, "missing")).toBeNull();
  });
});

describe("header and footer presets (R4, R7)", () => {
  const types = (d: Doc, area: string): string[] => {
    const out: string[] = [];
    const walk = (ns: DNode[] | null | undefined) =>
      (ns ?? []).forEach((n) => {
        if (!["group", "columns", "column"].includes(n.type)) out.push(n.type);
        walk(n.children);
      });
    walk(d.parts?.find((p) => p.area === area)?.nodes);
    return out.sort();
  };
  it("recognises the starter's header and keeps its pieces through every preset", () => {
    const d = simple();
    expect(presetOf(d, "header")).toBe("classic");
    const withExtra = insert(d, "part:header/0", { type: "paragraph", props: { text: "Open daily" } })!.doc;
    for (const p of headerPresets) {
      const next = applyPartPreset(withExtra, "header", p.id);
      expect(presetOf(next, "header")).toBe(p.id);
      const got = types(next, "header");
      // The title, menu and the extra paragraph always survive.
      for (const t of ["site-title", "menu", "paragraph"]) expect(got).toContain(t);
      const header = next.parts!.find((x) => x.area === "header")!;
      expect(header.nodes![0].props).toMatchObject({ tag: "header", padding: "1.5rem" });
      expect(JSON.stringify(header.nodes)).toContain('"menu":"main"');
    }
    // Back to classic: the pieces centred or added stay, nothing duplicates.
    const round = applyPartPreset(applyPartPreset(withExtra, "header", "social"), "header", "classic");
    expect(types(round, "header")).toEqual(["menu", "paragraph", "site-title", "social-link", "social-links"]);
  });
  it("lays out the footer, keeping its colours", () => {
    const d = simple();
    for (const p of footerPresets) {
      const next = applyPartPreset(d, "footer", p.id);
      expect(presetOf(next, "footer")).toBe(p.id);
      expect(next.parts!.find((x) => x.area === "footer")!.nodes![0].props).toMatchObject({
        tag: "footer",
        background: "contrast",
        color: "base",
      });
      expect(types(next, "footer")).toContain("copyright");
    }
    // The starter's "Made with Studiora." line is never lost.
    expect(types(applyPartPreset(d, "footer", "bar"), "footer")).toContain("paragraph");
    expect(applyPartPreset(d, "footer", "nope")).toBe(d);
  });
});

describe("S5 document helpers", () => {
  const base = (): Doc => JSON.parse(simpleJSON);
  it("updateSite sets, clears and drops an empty site", () => {
    let d = updateSite(base(), { language: "fr", direction: "rtl" });
    expect(d.site).toEqual({ language: "fr", direction: "rtl" });
    d = updateSite(d, { language: "" });
    expect(d.site).toEqual({ direction: "rtl" });
    d = updateSite(d, { direction: "" });
    expect(d.site).toBeUndefined();
  });
  it("updatePart toggles the header overlay without touching sticky", () => {
    const header = base().parts!.find((p) => p.area === "header")!;
    let d = updatePart(base(), header.id, { overlay: true });
    expect(d.parts!.find((p) => p.id === header.id)).toMatchObject({ overlay: true });
    expect(d.parts!.find((p) => p.id === header.id)!.sticky).toBeUndefined();
    d = updatePart(d, header.id, { overlay: false });
    expect(d.parts!.find((p) => p.id === header.id)!.overlay).toBeUndefined();
  });
});

describe("table rows and columns", () => {
  const withTable = () => {
    const d: Doc = JSON.parse(simpleJSON);
    const r = insert(d, "page:home", spec("table")!.make(d))!;
    return { doc: r.doc, table: r.path };
  };
  const shape = (d: Doc, table: string) => getNode(d, table)!.children!.map((r) => r.children!.length);
  it("finds the table, row and column of a selection", () => {
    const { doc, table } = withTable();
    expect(tableAt(doc, `${table}/1/0`)).toEqual({ table, row: 1, col: 0 });
    expect(tableAt(doc, `${table}/1`)).toEqual({ table, row: 1, col: -1 });
    expect(tableAt(doc, table)).toEqual({ table, row: -1, col: -1 });
    expect(tableAt(doc, "page:home/0")).toBeNull();
  });
  it("inserts rows with a cell per column and columns in every row", () => {
    const { doc, table } = withTable();
    const r = insertTableRow(doc, table, 1)!;
    expect(shape(r.doc, table)).toEqual([2, 2, 2]);
    expect(r.path).toBe(`${table}/1/0`);
    const c = insertTableColumn(r.doc, table, 0, 2)!;
    expect(shape(c.doc, table)).toEqual([3, 3, 3]);
    expect(getNode(c.doc, `${table}/2/1`)!.props?.text).toBe("Monday");
    expect(c.path).toBe(`${table}/2/0`);
  });
  it("removes rows and columns but never the last one", () => {
    const { doc, table } = withTable();
    const one = removeTableRow(doc, table, 0)!;
    expect(shape(one, table)).toEqual([2]);
    expect(removeTableRow(one, table, 0)).toBeNull();
    const col = removeTableColumn(one, table, 1)!;
    expect(shape(col, table)).toEqual([1]);
    expect(getNode(col, `${table}/0/0`)!.props?.text).toBe("Monday");
    expect(removeTableColumn(col, table, 0)).toBeNull();
  });
});

describe("menu presets", () => {
  it("set the menu defaults, are recognised, and Plain clears them", () => {
    const d = simple();
    expect(menuPresetOf(d)).toBe(d.tokens.elements?.menu ? "" : "plain");
    for (const p of menuPresets) {
      const next = applyMenuPreset(d, p.id);
      expect(menuPresetOf(next)).toBe(p.id);
      expect(d.tokens.elements?.menu).toEqual(simple().tokens.elements?.menu); // input untouched
    }
    const bar = applyMenuPreset(d, "bar");
    expect(bar.tokens.elements?.menu?.background).toBe(d.tokens.base.text);
    expect(bar.tokens.elements?.menu?.color).toBe(d.tokens.base.background);
    expect(applyMenuPreset(bar, "plain").tokens.elements?.menu).toBeUndefined();
    expect(applyMenuPreset(d, "nope")).toBe(d);
  });
});

describe("slideshow position", () => {
  it("moves a slideshow between the top of a page and the header", () => {
    const d = simple();
    const home = d.pages!.find((p) => p.home)!;
    const header = d.parts!.find((p) => p.area === "header")!;
    const show = { type: "slideshow", children: [{ type: "slide", children: [] }] };
    const withShow = insert(d, `page:${home.id}`, show, 1)!;
    const up = placeSlideshow(withShow.doc, withShow.path, "header", home.id)!;
    expect(up.path).toBe(`part:${header.id}/${header.nodes!.length}`);
    expect(getNode(up.doc, up.path)?.type).toBe("slideshow");
    expect(up.doc.pages!.find((p) => p.home)!.nodes).toEqual(d.pages!.find((p) => p.home)!.nodes);
    const down = placeSlideshow(up.doc, up.path, "page", home.id)!;
    expect(down.path).toBe(`page:${home.id}/0`);
    expect(down.doc.parts).toEqual(d.parts);
    expect(placeSlideshow(down.doc, down.path, "page", home.id)!.doc).toBe(down.doc);
    expect(placeSlideshow(d, `page:${home.id}/0`, "header", home.id)).toBeNull(); // not a slideshow
  });
});

describe("widget area rows", () => {
  it("make one area per cell, with names the design does not use yet", () => {
    const d = simple();
    const row = areaRow(d, 3);
    expect(row.type).toBe("columns");
    expect(row.children!.map((c) => c.props?.width)).toEqual(["33.33%", "33.33%", "33.33%"]);
    const names = row.children!.map((c) => c.children![0].props!.name);
    expect(new Set(names).size).toBe(3);
    const withRow = insert(d, `part:${d.parts!.find((p) => p.area === "footer")!.id}`, row)!;
    const again = areaRow(withRow.doc, 2).children!.map((c) => c.children![0].props!.name);
    for (const n of again) expect(names).not.toContain(n);
  });
});

describe("post templates (S7)", () => {
  it("adds single and archive from the index template, its content slot holding the post nodes", () => {
    const d = JSON.parse(simpleJSON) as Doc;
    const next = addPostTemplates(d)!;
    const single = next.templates!.find((t) => t.id === "single")!;
    const archive = next.templates!.find((t) => t.id === "archive")!;
    const types = (t: { nodes: DNode[] | null }): string[] => {
      const out: string[] = [];
      const walk = (ns: DNode[] | null | undefined) => (ns ?? []).forEach((n) => (out.push(n.type), walk(n.children)));
      walk(t.nodes);
      return out;
    };
    expect(types(single)).toEqual(expect.arrayContaining(["breadcrumbs", "post-title", "post-date", "post-image", "content"]));
    expect(types(archive)).toEqual(expect.arrayContaining(["post-list", "post-title", "pagination"]));
    expect(types(archive)).not.toContain("content");
    // One title each: the base template's page-title gives way.
    expect(types(single).filter((t) => t === "page-title")).toHaveLength(0);
    expect(types(archive).filter((t) => t === "page-title")).toHaveLength(1);
    // The rest of the index template (header and footer parts) is kept.
    const base = d.templates!.find((t) => t.id === "index")!;
    expect(types(single).filter((t) => t === "part")).toHaveLength(types(base).filter((t) => t === "part").length);
    expect(addPostTemplates(next)).toBeNull();
  });
  it("retains a shared sidebar and gives copied widget areas distinct names", () => {
    const before = JSON.parse(simpleJSON) as Doc;
    const index = before.templates!.find((t) => t.id === "index")!;
    index.sidebar = { part: "test-sidebar", side: "left", width: "18rem", height: "full" };
    before.parts!.push({ id: "test-sidebar", name: "Sidebar", area: "sidebar", nodes: [] });
    index.nodes!.push({ type: "area", props: { name: "index-widgets", label: "Editor picks" } });

    const after = addPostTemplates(before)!;
    const single = after.templates!.find((t) => t.id === "single")!;
    const archive = after.templates!.find((t) => t.id === "archive")!;
    const walk = (nodes: DNode[] | null | undefined): DNode[] => (nodes ?? []).flatMap((node) => [node, ...walk(node.children)]);

    expect(single.sidebar).toEqual(index.sidebar);
    expect(archive.sidebar ?? null).toBeNull();
    const archiveColumns = walk(archive.nodes).find(
      (node) =>
        node.type === "columns" && node.children?.some((col) => col.children?.some((part) => part.props?.ref === "test-sidebar")),
    );
    expect(archiveColumns?.children?.[0]).toEqual({
      type: "column",
      props: { width: "18rem", minHeight: "100vh" },
      children: [{ type: "part", props: { ref: "test-sidebar" } }],
    });
    expect(walk(archiveColumns?.children?.[1].children).some((node) => node.type === "post-list")).toBe(true);
    const widgetNames = after.templates!.flatMap((t) =>
      walk(t.nodes)
        .filter((n) => n.type === "area")
        .map((n) => n.props?.name),
    );
    expect(widgetNames).toHaveLength(3);
    expect(new Set(widgetNames).size).toBe(3);
    expect(walk(index.nodes).find((node) => node.type === "area")?.props?.name).toBe("index-widgets");
  });

  it("mirrors design.PreviewPosts and the first sample post", () => {
    expect(samplesGo).toContain(`const PreviewPosts = "${previewPosts}"`);
    expect(samplesGo).toMatch(new RegExp(`SamplePosts = \\[\\]SamplePost\\{\\s*\\{\\s*Slug: "${firstSamplePost}"`));
    expect(postPreviewPath("archive")).toBe("_posts/");
    expect(postPreviewPath("single")).toBe(`_posts/${firstSamplePost}/`);
  });
});

describe("precise slideshow placement", () => {
  it("moves a nested page slideshow to the actual top of that page", () => {
    const doc = simple();
    const home = doc.pages!.find((p) => p.home)!;
    home.nodes = [{ type: "group", children: [{ type: "slideshow" }] }];
    const result = placeSlideshow(doc, `page:${home.id}/0/0`, "page", home.id)!;
    expect(result.path).toBe(`page:${home.id}/0`);
    expect(getNode(result.doc, result.path)?.type).toBe("slideshow");
  });

  it("moves a footer slideshow to the actual header", () => {
    const doc = simple();
    const footer = doc.parts!.find((p) => p.area === "footer")!;
    const header = doc.parts!.find((p) => p.area === "header")!;
    footer.nodes = [{ type: "slideshow" }];
    const result = placeSlideshow(doc, `part:${footer.id}/0`, "header", doc.pages![0].id)!;
    expect(result.path).toMatch(new RegExp(`^part:${header.id}/`));
    expect(result.doc.parts!.find((p) => p.id === footer.id)!.nodes).toHaveLength(0);
  });
});


it("creates an independent layout for one page while keeping the shared original", () => {
  const original = simple();
  const shared = original.templates!.find((template) => template.id === "page")!;
  const work = original.pages!.find((page) => page.id === "about")!;
  const result = copyPageLayout(original, work.id)!;
  expect(result.id).not.toBe(shared.id);
  expect(result.doc.pages!.find((page) => page.id === work.id)?.template).toBe(result.id);
  expect(result.doc.templates!.find((template) => template.id === result.id)?.nodes).toEqual(shared.nodes);
  expect(result.doc.templates!.find((template) => template.id === shared.id)).toEqual(shared);
  expect(result.doc.parts).toEqual(original.parts);
  expect(work.template).toBeUndefined();
});

it("switches a button between a native page and a URL without leaving both targets", () => {
  const added = insert(simple(), "page:home", spec("button")!.make(simple()))!;
  const native = setProp(added.doc, added.path, "page", "about");
  expect(getNode(native, added.path)?.props).toMatchObject({ page: "about" });
  expect(getNode(native, added.path)?.props?.url).toBeUndefined();
  const external = setProp(native, added.path, "url", "https://example.test/");
  expect(getNode(external, added.path)?.props).toMatchObject({ url: "https://example.test/" });
  expect(getNode(external, added.path)?.props?.page).toBeUndefined();
});

it("copies only the edited node path, preserving unrelated pages and undo snapshots", () => {
  const d = simple();
  const home = d.pages!.find((p) => p.id === "home")!;
  const sibling: DNode = { type: "paragraph", props: { text: "Sibling remains shared" } };
  const leaf: DNode = { type: "heading", props: { text: "Before typing" } };
  const group: DNode = { type: "group", children: [leaf, sibling] };
  home.nodes = [group, sibling];
  d.pages!.push(...Array.from({ length: 298 }, (_, i) => ({
    id: `reference-${i}`, slug: `reference-${i}`, title: `Reference ${i}`, status: "publish" as const,
    nodes: [{ type: "paragraph", props: { text: "Unrelated content.".repeat(80) } }],
  })));
  const other = d.pages![d.pages!.length - 1];
  const edited = setProp(d, "page:home/0/0", "text", "After typing");
  expect(getNode(edited, "page:home/0/0")?.props?.text).toBe("After typing");
  expect(getNode(d, "page:home/0/0")).toBe(leaf);
  expect(leaf.props?.text).toBe("Before typing");
  expect(getNode(edited, "page:home/0")).not.toBe(group);
  expect(getNode(edited, "page:home/0/1")).toBe(sibling);
  expect(getNode(edited, "page:home/1")).toBe(sibling);
  expect(edited.pages![edited.pages!.length - 1]).toBe(other);
  expect(edited.parts).toBe(d.parts);
  expect(edited.tokens).toBe(d.tokens);
  expect(setProp(d, "page:missing/0", "text", "nothing")).toBe(d);
});


it("checks sidebar availability without traversing the page payload", () => {
  let pageReads = 0;
  const doc = {
    ...JSON.parse(simpleJSON),
    templates: [
      { id: "nested", name: "Nested", nodes: [{ type: "group", children: [{ type: "content" }] }] },
      { id: "existing", name: "Existing", sidebar: { part: "sidebar", side: "right" }, nodes: [{ type: "content" }] },
      { id: "static", name: "Static", nodes: [{ type: "paragraph" }] },
    ],
    pages: [{ id: "unrelated", get nodes() { pageReads++; return []; } }],
  };
  expect(canAddSidebar(doc, "nested")).toBe(true);
  expect(canAddSidebar(doc, "existing")).toBe(false);
  expect(canAddSidebar(doc, "static")).toBe(false);
  expect(canAddSidebar(doc, "missing")).toBe(false);
  expect(pageReads).toBe(0);
  expect(addSidebar(doc, "nested")?.templates?.[0].sidebar?.side).toBe("right");
});

it("counts reusable project list colors before allowing a palette token to be removed", () => {
  const d = simple();
  const profile = {id: "notice", name: "Notice list", levels: [
    {bullets: {color: "accent"}},
    {bullets: {color: "accent"}, numbers: {color: "accent"}},
    {numbers: {numberStyle: "upper-roman"}},
  ]};
  const libraryDoc = Object.assign({}, d, {listStyles: [profile]});
  expect(tokenUses(libraryDoc, "colors", "accent")).toBe(tokenUses(d, "colors", "accent") + 3);
  expect(tokenUses(libraryDoc, "fonts", "accent")).toBe(tokenUses(d, "fonts", "accent"));
  expect(tokenUses({...libraryDoc, listStyles: null}, "colors", "accent")).toBe(tokenUses(d, "colors", "accent"));
});

it("keeps a published-page list and containing subtrees out of shared scopes", () => {
  const d = simple();
  const item = insertable(d, "page").find(s => s.type === "published-page-list");
  expect(item?.make(d)).toEqual({ type: "published-page-list", props: { pageListLimit: "6" } });
  const node = item!.make(d);
  expect(insert(d, "page:home", node)).not.toBeNull();
  const part = "part:" + d.parts![0].id;
  expect(insertable(d, "part").some(s => s.type === node.type)).toBe(false);
  expect(insert(d, part, node)).toBeNull();
  expect(insert(d, part, { type: "group", children: [node] })).toBeNull();
  expect(insert(d, "template:" + d.templates![0].id, node)).toBeNull();
});

it("protects custom palette colours used by gradients, overlays and selected words", () => {
  const doc = simple();
  const slug = "custom-123456";
  doc.tokens.colors = [...(doc.tokens.colors ?? []), { slug, name: "#123456", value: "#123456" }];
  doc.tokens.body = { ...doc.tokens.body, gradientFrom: slug };
  doc.tokens.elements = { ...doc.tokens.elements, button: { "gradientTo@mobile": slug } };
  doc.pages![0].nodes!.push({ type: "group", props: { backgroundOverlay: slug }, children: [
    { type: "heading", props: { text: "A heading", rich: `<span data-color="${slug}">A</span> heading` } },
  ] });
  expect(tokenUses(doc, "colors", slug)).toBe(4);
  expect(tokenUses(doc, "colors", slug.slice(0, -1))).toBe(0);
});

it("counts fonts and sizes given to some words", () => {
  const doc = simple();
  doc.pages![0].nodes!.push({ type: "heading", props: { text: "A heading",
    rich: '<span data-color="red" data-font="rare" data-size="giant" data-weight="400">A</span> heading' } });
  expect(tokenUses(doc, "fonts", "rare")).toBe(1);
  expect(tokenUses(doc, "fontSizes", "giant")).toBe(1);
  expect(tokenUses(doc, "fonts", "giant")).toBe(0);
});

it("turns a group into a card grid and back without leaving its card width", () => {
  const doc = { pages: [{ id: "p", nodes: [{ type: "group", props: { layout: "stack" }, children: [] }] }] } as unknown as Doc;
  const grid = setProp(doc, "page:p/0", "layout", "adaptive-grid");
  expect(getNode(grid, "page:p/0")!.props).toEqual({ layout: "adaptive-grid", gridMinCardWidth: "240" });
  expect(getNode(setProp(grid, "page:p/0", "layout", "row"), "page:p/0")!.props).toEqual({ layout: "row" });
});

it("page addresses keep accented letters as plain ones", () => {
  expect(slugify("Écume & Œuvres d’été")).toBe("ecume-oeuvres-d-ete");
});
