import simpleJSON from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { addPostTemplates, findFirst, getNode, parentOf, type Doc, type PostView } from "./doc";
import { ready } from "./ready";
import { studioTabs, type TabContext } from "./tabs";

const simple = (): Doc => JSON.parse(simpleJSON);

const context = (doc: Doc, selected = "", postView: PostView = ""): TabContext => ({
  doc,
  page: doc.pages?.[0],
  selected,
  select: () => {},
  showPanel: () => {},
  edit: () => {},
  addPage: () => {},
  deletePage: () => {},
  insertElement: () => {},
  clipboard: null,
  copy: () => {},
  paste: () => {},
  saveToLibrary: () => {},
  openLibrary: () => {},
  postView,
  setPostView: () => {},
});

describe("ribbon", () => {
  // Region tabs show unbuilt commands only for a schema batch the targets
  // do not compile yet (a ready.ts switch that is off), each naming its
  // wave. With every switch on, nothing is unbuilt and everything runs, so
  // a switch is never turned on over a half-built command. (This replaces
  // "no unbuilt command at all", which held while no batch was pending.)
  const gated: Record<string, keyof typeof ready> = {
    "R15 · S5": "siteSettings",
    "R16 · S5": "regionDepth",
    "R18 · S6b": "s6b",
    "R21 · S6b": "s6b",
    "R19 · S7": "s7",
  };
  it("has no unbuilt command on any tab once its batch is ready, whatever is selected", () => {
    const saved = { ...ready };
    try {
      for (const on of [false, true]) {
        if (on) for (const k of Object.keys(ready) as (keyof typeof ready)[]) ready[k] = true;
        else Object.assign(ready, saved);
        checkTabs(on);
      }
    } finally {
      Object.assign(ready, saved);
    }
  });
  const checkTabs = (allOn: boolean) => {
    const d = simple();
    const posts = addPostTemplates(d)!;
    const cases: [Doc, string, PostView][] = [
      ...["", findFirst(d, "page:home", "heading"), "part:header/0", "template:page/0"].map((s): [Doc, string, PostView] => [
        d,
        s,
        "",
      ]),
      [posts, "", "archive"],
      [posts, findFirst(posts, "template:archive", "post-title"), "archive"],
      [posts, "", "single"],
    ];
    for (const [doc, selected, postView] of cases) {
      const tabs = studioTabs(context(doc, selected, postView));
      expect(tabs.map((t) => t.label)).toEqual(
        expect.arrayContaining([
          "General",
          "Body",
          "Container",
          "Header",
          "Menu",
          "Slideshow",
          "Content",
          "Sidebar",
          "Footer",
          "Widget areas",
          "Elements",
        ]),
      );
      for (const tab of tabs)
        for (const g of tab.groups)
          for (const c of g.commands) {
            const where = `${tab.label} › ${c.label}`;
            if (c.unavailable && !allOn) {
              const wave = /^(R\d+ · S\d+b?), waiting for the targets$/.exec(c.unavailable)?.[1] ?? "";
              expect(gated[wave], `${where}: ${c.unavailable}`).toBeDefined();
              expect(ready[gated[wave]], `${where} is gated by a switch that is on`).toBe(false);
              continue;
            }
            expect(c.unavailable, where).toBeUndefined();
            expect(c.run, `${where} does something`).toBeTypeOf("function");
          }
    }
  };
  it("follows TemplateToaster's region tabs, in order, each region with its style groups", () => {
    const tabs = studioTabs(context(simple()));
    expect(tabs.filter((t) => !t.contextual).map((t) => t.label)).toEqual([
      "General",
      "Body",
      "Container",
      "Header",
      "Menu",
      "Slideshow",
      "Content",
      "Sidebar",
      "Footer",
      "Widget areas",
      "Elements",
    ]);
    for (const id of ["container", "header", "menu", "slideshow", "sidebar", "footer"]) {
      const groups = tabs.find((t) => t.id === id)!.groups.map((g) => g.label);
      // Atlas order: the tab's first group, then Background, Layout, Effects.
      expect(groups.slice(1, 4), id).toEqual(["Background", "Layout", "Effects"]);
      const layout = tabs.find((t) => t.id === id)!.groups.find((g) => g.label === "Layout")!;
      expect(layout.commands.every((c) => c.small)).toBe(true);
    }
  });
});

describe("posts (S7)", () => {
  const run = (doc: Doc, id: string, selected = "", postView: PostView = "") => {
    let out: { doc: Doc; path?: string } | null = null;
    const ctx = { ...context(doc, selected, postView), edit: (d: Doc, path?: string) => (out = { doc: d, path }) };
    const c = studioTabs(ctx)
      .flatMap((t) => t.groups.flatMap((g) => g.commands))
      .find((x) => x.id === id)!;
    return { c, run: () => (c.run?.(), out as { doc: Doc; path?: string } | null) };
  };
  const on = <T>(f: () => T): T => {
    const saved = { ...ready };
    ready.s7 = true;
    try {
      return f();
    } finally {
      Object.assign(ready, saved);
    }
  };
  it("asks for a post view, then puts post fields in the archive's post list", () =>
    on(() => {
      const d = addPostTemplates(simple())!;
      expect(run(d, "post-add-post-date").c.disabled).toMatch(/Show the posts page/);
      const r = run(d, "post-add-post-date", "", "archive").run()!;
      expect(r.path).toMatch(/^template:archive\//);
      expect(getNode(r.doc, parentOf(r.path!))?.type).toBe("post-list");
      expect(getNode(r.doc, r.path!)?.type).toBe("post-date");
    }));
  it("puts post fields anywhere in the single template", () =>
    on(() => {
      const d = addPostTemplates(simple())!;
      const r = run(d, "post-add-post-read-more", "", "single").run()!;
      expect(r.path).toMatch(/^template:single\//);
    }));
  it("needs the post templates before adding to them", () =>
    on(() => expect(run(simple(), "post-add-pagination", "", "archive").c.disabled).toBe("Add the post templates first")));
  it("toggles the header menu's mega panel", () =>
    on(() => {
      const d = simple();
      const r = run(d, "menu-mega").run()!;
      expect(getNode(r.doc, r.path!)?.props?.submenu).toBe("mega");
      expect(run(r.doc, "menu-mega").c.pressed).toBe(true);
      const back = run(r.doc, "menu-mega").run()!;
      expect(getNode(back.doc, back.path!)?.props?.submenu ?? "").toBe("");
    }));
  it("adds breadcrumbs to the header", () =>
    on(() => {
      const r = run(simple(), "header-add-breadcrumbs").run()!;
      expect(r.path).toMatch(/^part:header\//);
      expect(getNode(r.doc, r.path!)?.type).toBe("breadcrumbs");
    }));
});
