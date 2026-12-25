import blankJSON from "../../../starters/designs/blank.json?raw";
import simpleJSON from "../../../starters/designs/simple.json?raw";
import { describe, expect, it, vi } from "vitest";
import { addPostTemplates, findFirst, getNode, parentOf, type Doc, type PostView } from "./doc";
import { ready } from "./ready";
import { studioTabs, type TabContext } from "./tabs";
import { visibleRibbonTabs } from "./Ribbon";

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
  duplicatePage: () => {},
  insertElement: () => {},
  openContainers: () => {},
  clipboard: null,
  copy: () => {},
  paste: () => {},
  saveToLibrary: () => {},
  openLibrary: () => {},
  postView,
  setPostView: () => {},
});

it("keeps the Editor for text in a header, beside the header's own tab", () => {
  const doc = simple(), header = doc.parts!.find(part => part.area === "header")!;
  header.nodes = [{ type: "group", children: [{ type: "paragraph", props: { text: "Open daily" } }] }];
  const shown = visibleRibbonTabs(studioTabs(context(doc, `part:${header.id}/0/0`)), "format").filter(tab => tab.contextual).map(tab => tab.id);
  expect(shown).toEqual(["format", "header", "editor"]);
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
          "Elements",
          "Components",
          "Pages",
          "Posts",
          "Sidebar",
          "Footer",
          "Regions",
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
  it("starts with task tabs and shows named regions only when applicable", () => {
    const doc = simple();
    const tabs = studioTabs(context(doc));
    expect(visibleRibbonTabs(tabs, "general").slice(0, 8).map((t) => t.label)).toEqual([
      "General", "Container", "Elements", "Components", "Pages", "Posts", "Menu", "Regions",
    ]);
    for (const id of ["body", "header", "footer", "slideshow", "sidebar"])
      expect(visibleRibbonTabs(tabs, "general").find((tab) => tab.id === id)).toBeUndefined();
    expect(visibleRibbonTabs(tabs, "sidebar").some((tab) => tab.id === "sidebar")).toBe(true);
    const header = studioTabs(context(doc, "part:header/0"));
    expect(visibleRibbonTabs(header, "content").some((tab) => tab.id === "header")).toBe(true);
    expect(visibleRibbonTabs(header, "content").some((tab) => tab.id === "footer")).toBe(false);
  });

  it("gives each primary authoring command one permanent home without renaming its ID", () => {
    const tabs = studioTabs(context(simple()));
    const commandHomes = (id: string) => tabs.flatMap((tab) =>
      tab.groups.flatMap((group) => group.commands.filter((command) => command.id === id)
        .map(() => [tab.id, group.label])));
    expect(commandHomes("container-add")).toEqual([["container", "Layout boxes"]]);
    expect(commandHomes("insert-heading")).toEqual([["content", "Text"]]);
    expect(commandHomes("insert-separator")).toEqual([["content", "Dividers"]]);
    expect(commandHomes("wave-divider")).toEqual([["content", "Dividers"]]);
    expect(commandHomes("insert-table")).toEqual([["insert", "Table"]]);
    expect(commandHomes("insert-contact-form")).toEqual([["insert", "Objects"]]);
    expect(commandHomes("shape-gallery")).toEqual([["insert", "Shapes"]]);
  });

  it("opens region tools explicitly and selects the visible region without editing", () => {
    const select = vi.fn(), activateTab = vi.fn(), edit = vi.fn();
    const doc = simple();
    const tabs = studioTabs({ ...context(doc), activateTab, select, edit });
    const regions = tabs.find((t) => t.id === "regions")!;
    const commands = regions.groups[0].commands;
    expect(commands.map((c) => c.id)).toEqual([
      "region-open-body", "region-open-header", "region-open-footer", "region-open-slideshow", "region-open-sidebar",
    ]);
    commands.find((c) => c.id === "region-open-header")!.run?.();
    expect(activateTab).toHaveBeenCalledWith("header");
    expect(select).toHaveBeenCalledWith("part:header/0");
    expect(edit).not.toHaveBeenCalled();
  });

  it("adds reusable optional outer strips in page order and preserves content when hidden", () => {
    const doc = simple();
    const edit = vi.fn();
    const activateTab = vi.fn();
    const select = vi.fn();
    const command = (d: Doc, id: string) => studioTabs({ ...context(d), edit, activateTab, select })
      .find((tab) => tab.id === "regions")!.groups.flatMap((g) => g.commands).find((c) => c.id === id)!;

    command(doc, "region-before-header").run?.();
    const [withTop, topPath] = edit.mock.lastCall!;
    command(withTop, "region-after-footer").run?.();
    const [next, bottomPath] = edit.mock.lastCall!;
    expect(topPath).toBe("part:before-header/0");
    expect(bottomPath).toBe("part:after-footer/0");
    expect(activateTab).toHaveBeenLastCalledWith("content");
    expect(doc.parts?.some((part) => part.id === "before-header" || part.id === "after-footer")).toBe(false);
    for (const original of doc.templates ?? []) {
      const nodes = next.templates.find((t: { id: string }) => t.id === original.id).nodes;
      expect(nodes[0]).toEqual({ type: "part", props: { ref: "before-header" } });
      expect(nodes.slice(1, -1)).toEqual(original.nodes);
      expect(nodes.at(-1)).toEqual({ type: "part", props: { ref: "after-footer" } });
    }
    command(next, "region-after-footer").run?.();
    expect(select).toHaveBeenCalledWith(bottomPath);
    expect(edit).toHaveBeenCalledTimes(2);
    command(next, "region-hide-after-footer").run?.();
    const [hidden] = edit.mock.lastCall!;
    expect(hidden.parts).toEqual(next.parts);
    expect(hidden.templates).toEqual(withTop.templates);
    command(hidden, "region-after-footer").run?.();
    expect(edit.mock.lastCall![0]).toEqual(next);
  });

  it("keeps layout boxes, basic elements and ready-made inserts in separate tabs", () => {
    const openHeroPatterns = vi.fn(), openShapes = vi.fn();
    const ctx = { ...context(simple()), openHeroPatterns, openShapes };
    const tabs = studioTabs(ctx);
    const find = (id: string) => tabs.filter(t => t.groups.some(g => g.commands.some(c => c.id === id))).map(t => t.id);
    for (const id of ["container-add", "rows"]) expect(find(id), id).toEqual(["container"]);
    for (const id of ["insert-columns", "insert-group"]) expect(find(id), id).toEqual([]);
    for (const id of ["insert-heading", "insert-image", "insert-icon", "insert-spacer"]) expect(find(id), id).toEqual(["content"]);
    for (const id of ["insert-table", "shape-gallery", "insert-slideshow", "add-hero", "hero-patterns",
      "header-presets", "footer-presets", "header-add-container", "footer-add-container", "footer-columns",
      "parts-browser", "widget-area", "area-in-header", "area-row-2", "library"]) expect(find(id), id).toEqual(["insert"]);
    regionCommand(ctx, "hero-patterns").run?.();
    regionCommand(ctx, "shape-gallery").run?.();
    expect(openHeroPatterns).toHaveBeenCalledOnce();
    expect(openShapes).toHaveBeenCalledOnce();
  });

  it("keeps structural and region formatting groups", () => {
    const tabs = studioTabs(context(simple()));
    for (const id of ["container", "header", "menu", "slideshow", "sidebar", "footer"]) {
      const groups = tabs.find((t) => t.id === id)!.groups.map((g) => g.label);
      const styleGroups = groups.slice(groups.indexOf("Background"), groups.indexOf("Background") + 3);
      expect(styleGroups, id).toEqual(["Background", "Layout", "Effects"]);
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
      expect(run(d, "post-add-post-date").c.disabled).toMatch(/from the Posts tab/);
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

describe("ribbon arrangement boundaries", () => {
  it.each(["page", "part", "template"] as const)("only enables movement toward an existing sibling in %s", (scope) => {
    const doc = simple();
    const [owner] = (scope === "page" ? doc.pages : scope === "part" ? doc.parts : doc.templates) ?? [];
    owner!.nodes = [
      { type: "group", children: [{ type: "paragraph" }, { type: "heading" }] },
      { type: "heading" },
    ];
    const root = `${scope}:${owner!.id}`;
    const check = (path: string, up: boolean, down: boolean) => {
      const commands = studioTabs(context(doc, path)).find((t) => t.id === "format")!
        .groups.flatMap((group) => group.commands);
      expect(!commands.find((c) => c.id === "move-up")!.disabled).toBe(up);
      expect(!commands.find((c) => c.id === "move-down")!.disabled).toBe(down);
    };
    check(`${root}/0`, false, true);
    check(`${root}/1`, true, false);
    check(`${root}/0/0`, false, true);
    check(`${root}/0/1`, true, false);
  });
});

it("opens responsive styles without switching the selected scope", () => {
  const layoutClick = vi.fn(), scopeClick = vi.fn(), focus = vi.fn();
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => cb(0));
  vi.stubGlobal("document", {
    querySelector: (selector: string) => {
      if (selector === '.inspector [data-inspector-tab="layout"]') {
        return { getAttribute: () => "false", click: layoutClick };
      }
      if (selector === '.inspector .style-editor [data-breakpoint][aria-pressed="true"]') {
        return { title: "Mobile uniquement (moins de 600 px)", click: scopeClick, focus };
      }
      return null;
    },
  });
  try {
    const doc = simple();
    const heading = findFirst(doc, "page:home", "heading");
    const commands = studioTabs(context(doc, heading)).find((t) => t.id === "format")!
      .groups.flatMap((group) => group.commands);
    commands.find((c) => c.id === "box-devices")!.run?.();
    expect(layoutClick).toHaveBeenCalledOnce();
    expect(focus).toHaveBeenCalledOnce();
    expect(scopeClick).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([
  ["box-padding", "layout", "padding"],
  ["box-bg", "appearance", "background"],
  ["entrance", "motion", "animation"],
])("opens the tab that owns %s before focusing its field", (id, tab, prop) => {
  const open = vi.fn(), focus = vi.fn();
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => cb(0));
  vi.stubGlobal("document", {
    querySelector: (selector: string) => {
      if (selector === `.inspector [data-inspector-tab="${tab}"]`) return { getAttribute: () => "false", click: open };
      if (selector === ".inspector .style-editor") return {
        querySelector: (field: string) => field.startsWith(`[id="st-${prop}"]`) && {
          closest: () => null, focus, scrollIntoView() {},
        },
      };
      return null;
    },
  });
  try {
    const doc = simple();
    const heading = findFirst(doc, "page:home", "heading");
    regionCommand(context(doc, heading), id).run?.();
    expect(open).toHaveBeenCalledOnce();
    expect(focus).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
  }
});

describe("container and selection commands", () => {
  const command = (ctx: TabContext, id: string) => studioTabs(ctx)
    .flatMap((t) => t.groups.flatMap((group) => group.commands)).find((c) => c.id === id)!;

  it.each(["archive", "single"] as const)("opens the shared layout picker without editing the %s template", (view) => {
    const doc = addPostTemplates(simple())!;
    const edit = vi.fn(), openContainers = vi.fn();
    const rows = command({ ...context(doc, "", view), edit, openContainers }, "rows");
    expect(rows.disabled).toBeTruthy();
    expect(rows.label).toBe("Select row");
    const add = command({ ...context(doc, "", view), edit, openContainers }, "container-add");
    expect(add.disabled).toBeUndefined();
    add.run?.();
    expect(openContainers).toHaveBeenCalledWith(false);
    expect(edit).not.toHaveBeenCalled();
  });

  it("selects an existing row without editing or opening the picker", () => {
    const doc = simple();
    const row = findFirst(doc, "page:home", "columns");
    const edit = vi.fn(), select = vi.fn(), openContainers = vi.fn();
    vi.stubGlobal("requestAnimationFrame", vi.fn());
    try {
      const rows = command({ ...context(doc, row), edit, select, openContainers }, "rows");
      expect(rows.label).toBe("Select row");
      rows.run?.();
      expect(select).toHaveBeenCalledWith(row);
      expect(edit).not.toHaveBeenCalled();
      expect(openContainers).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("offers a picker for a selected part even without an open page", () => {
    const openContainers = vi.fn();
    const add = command({ ...context(simple(), "part:header/0"), page: undefined, openContainers }, "container-add");
    expect(add.disabled).toBeUndefined();
    add.run?.();
    expect(openContainers).toHaveBeenCalledWith(false);
  });

  it("labels a regional shortcut as Add before insertion and Select afterwards", () => {
    const doc = simple();
    const edit = vi.fn(), select = vi.fn();
    const absent = command({ ...context(doc), edit, select }, "logo");
    expect(absent.action).toBe("add");
    absent.run?.();
    const [next, path] = edit.mock.calls[0];
    expect(path).toMatch(/^part:header\//);

    edit.mockClear();
    const present = command({ ...context(next), edit, select }, "logo");
    expect(present.action).toBe("select");
    present.run?.();
    expect(select).toHaveBeenCalledWith(path);
    expect(edit).not.toHaveBeenCalled();
  });

  it("keeps contextual tabs at the same positions when selection changes", () => {
    const doc = simple();
    const empty = studioTabs(context(doc));
    const selected = studioTabs(context(doc, findFirst(doc, "page:home", "heading")));
    expect(selected.map(({ id }) => id)).toEqual(empty.map(({ id }) => id));
    expect(empty.find(({ id }) => id === "format")?.empty).toBeTruthy();
    expect(selected.find(({ id }) => id === "format")?.empty).toBeUndefined();
  });
});

it("offers background video only for regions with an editable container", () => {
  const doc = simple();
  const video = () => studioTabs(context(doc)).find((tab) => tab.id === "header")!.groups
    .flatMap((group) => group.commands).find((command) => command.id === "header-box-video")!;
  expect(video().disabled).toBeUndefined();
  const header = doc.parts!.find((part) => part.area === "header")!;
  header.nodes = [{ type: "heading", props: { text: "A simple header" } }];
  expect(video().disabled).toBe("Background video needs a container");
});

describe("region insertion", () => {
  it.each([
    ["header-add-text", "header"],
    ["logo", "header"],
    ["area-in-header", "header"],
    ["area-in-footer", "footer"],
  ])("places %s beside a restricted first container", (id, area) => {
    const doc = simple();
    const part = doc.parts?.find((candidate) => candidate.area === area)!;
    part.nodes = [{ type: "social-links", children: [{ type: "social-link" }] }];
    const edit = vi.fn();
    const command = studioTabs({ ...context(doc), edit }).flatMap((t) =>
      t.groups.flatMap((g) => g.commands),
    ).find((c) => c.id === id)!;
    expect(command.disabled).toBeUndefined();
    command.run?.();
    expect(edit).toHaveBeenCalledWith(expect.anything(), `part:${part.id}/1`);
    expect(edit.mock.calls[0][0].parts.find((candidate: { id: string }) => candidate.id === part.id).nodes[0]).toEqual(part.nodes[0]);
  });
});

describe("active template sidebar", () => {
  it("selects the new sidebar so its regional tools are discoverable", () => {
    const doc = simple();
    const edit = vi.fn();
    const add = regionCommand({ ...context(doc), edit }, "sidebar");
    expect(add.label).toBe("Add sidebar");
    add.run?.();
    const [next, selected] = edit.mock.calls[0];
    expect(selected).toBe("part:sidebar/0");
    expect(visibleRibbonTabs(studioTabs(context(next, selected)), "container").some((tab) => tab.id === "sidebar")).toBe(true);
  });

  it.each(["", "single"] as const)("targets its sidebar instead of the first sidebar (%s)", (view) => {
    const doc = addPostTemplates(simple())!;
    const page = doc.pages![0];
    page.template = "page";
    const tpl = doc.templates!.find((candidate) => candidate.id === (view || page.template))!;
    tpl.sidebar = { part: "visible-sidebar", side: "right" };
    doc.parts!.push(
      { id: "unrelated-sidebar", name: "Hidden sidebar", area: "sidebar", nodes: [{ type: "group" }] },
      { id: "visible-sidebar", name: "Visible sidebar", area: "sidebar", nodes: [{ type: "group" }] },
    );
    const edit = vi.fn();
    const select = vi.fn();
    const commands = studioTabs({ ...context(doc, "", view), edit, select }).flatMap((t) =>
      t.groups.flatMap((g) => g.commands),
    );
    const command = (id: string) => commands.find((c) => c.id === id)!;
    expect(command("sidebar").label).toBe("Edit sidebar");
    command("sidebar").run?.();
    expect(select).toHaveBeenLastCalledWith("part:visible-sidebar/0");
    command("area-in-sidebar").run?.();
    expect(edit).toHaveBeenLastCalledWith(expect.anything(), expect.stringMatching(/^part:visible-sidebar\//));
    command("widget-area").run?.();
    expect(edit).toHaveBeenLastCalledWith(expect.anything(), expect.stringMatching(/^part:visible-sidebar\//));
  });
});

it("routes page settings into the page tool without changing the selected element", () => {
  const doc = simple();
  const selected = findFirst(doc, "page:home", "heading");
  const showPanel = vi.fn();
  const select = vi.fn();
  const cmd = studioTabs({ ...context(doc, selected), showPanel, select }).flatMap((t) =>
    t.groups.flatMap((g) => g.commands),
  ).find((c) => c.id === "page-settings")!;
  cmd.run?.();
  expect(showPanel).toHaveBeenCalledWith("page-settings");
  expect(select).not.toHaveBeenCalled();
});

const regionCommand = (ctx: TabContext, id: string) => studioTabs(ctx)
  .flatMap((tab) => tab.groups.flatMap((group) => group.commands)).find((item) => item.id === id)!;

it("adds a non-slideshow hero at the start of the page without replacing content", () => {
  const d = simple();
  const edit = vi.fn();
  const add = regionCommand({ ...context(d, "part:header/0"), edit }, "add-hero");
  expect(add.disabled).toBeUndefined();
  add.run?.();
  const [next, path] = edit.mock.calls[0];
  expect(path).toBe("page:" + d.pages![0].id + "/0");
  expect(getNode(next, path)).toMatchObject({ type: "group", props: { tag: "section" }, children: [] });
  expect(next.pages[0].nodes.slice(1)).toEqual(d.pages![0].nodes);
  expect(next.parts).toEqual(d.parts);
});

it("adds layout to the header and footer referenced by the current template, not the first parts", () => {
  const d = simple();
  const openContainers = vi.fn();
  const select = vi.fn();
  const tpl = d.templates!.find((t) => t.id === "page")!;
  d.pages![0].template = tpl.id;
  d.parts!.push(
    { id: "new-header", area: "header", name: "Header for this template", nodes: [{ type: "group" }] },
    { id: "new-footer", area: "footer", name: "Footer for this template", nodes: [] },
  );
  tpl.nodes = [
    { type: "group", children: [{ type: "part", props: { ref: "new-header" } }] },
    { type: "content" }, { type: "part", props: { ref: "new-footer" } },
  ];
  const showPanel = vi.fn();
  const ctx = { ...context(d), openContainers, select, showPanel };
  regionCommand(ctx, "header-presets").run?.();
  expect(showPanel).toHaveBeenLastCalledWith("header-presets", undefined, { partId: "new-header" });
  regionCommand(ctx, "footer-presets").run?.();
  expect(showPanel).toHaveBeenLastCalledWith("footer-presets", undefined, { partId: "new-footer" });
  regionCommand(ctx, "header-add-container").run?.();
  expect(openContainers).toHaveBeenLastCalledWith(false, "part:new-header/0");
  regionCommand(ctx, "footer-add-container").run?.();
  expect(openContainers).toHaveBeenLastCalledWith(false, "part:new-footer");
  regionCommand(ctx, "select-header").run?.();
  expect(select).toHaveBeenLastCalledWith("part:new-header/0");
});

it("opens the menu from the active header for submenu editing", () => {
  const d = simple();
  const showPanel = vi.fn();
  d.menus!.push({ id: "custom-nav", name: "Custom navigation", items: [] });
  const header = d.parts!.find((p) => p.area === "header")!;
  const menu = getNode(d, findFirst(d, `part:${header.id}`, "menu"))!;
  menu.props = { menu: "custom-nav" };
  regionCommand({ ...context(d), showPanel }, "menu-editor").run?.();
  expect(showPanel).toHaveBeenCalledWith("menu", undefined, { menuId: "custom-nav", partId: "footer" });
});


it("adds a populated first navigation to a blank site's visible header", async () => {
  const doc: Doc = JSON.parse(blankJSON);
  doc.pages!.push({ id: "work", slug: "work", title: "Projects", status: "publish", nodes: [] },
    { id: "hidden", slug: "hidden", title: "Draft", status: "draft", nodes: [] });
  const edit = vi.fn();
  const add = regionCommand({ ...context(doc), edit }, "add-header-menu");
  expect(add.disabled).toBeUndefined();
  await add.run?.();
  const [next, path] = edit.mock.calls[0];
  expect(path).toMatch(/^part:header\//);
  expect(getNode(next, path)?.type).toBe("menu");
  expect(next.menus[0].items.map((item: { page: string }) => item.page)).toEqual(["home", "work"]);
  expect(doc.menus).toEqual([]);
  expect(regionCommand(context(next), "select-menu").disabled).toBeUndefined();
});

it("puts the first navigation in the header row, not in the selected small box", async () => {
  const doc: Doc = JSON.parse(blankJSON);
  const header = doc.parts!.find((part) => part.area === "header")!;
  header.nodes = [{ type: "group", props: { layout: "constrained" }, children: [
    { type: "group", props: { layout: "row" }, children: [
      { type: "group", props: { layout: "stack" }, children: [{ type: "paragraph", props: { text: "Tagline" } }] }] }] }];
  const edit = vi.fn();
  await regionCommand({ ...context(doc, `part:${header.id}/0/0/0/0`), edit }, "add-header-menu").run?.();
  expect(edit.mock.calls[0][1]).toBe(`part:${header.id}/0/0/1`);
});

it("offers the language switcher with navigation tools before any menu is selected", () => {
  const doc = simple();
  doc.site = { ...doc.site, locales: [{ tag: "fr", label: "Français" }] };
  const tabs = studioTabs(context(doc, "page:home/0"));
  const menu = tabs.find((tab) => tab.id === "menu")!;
  const command = menu.groups.flatMap((group) => group.commands).find((cmd) => cmd.id === "menu-language-switcher");
  expect(command?.label).toBe("Language switcher");
  expect(command?.disabled).toBeUndefined();
});

it("offers the published-page list in the finder only on the current website page", () => {
  const doc = simple(), add = vi.fn();
  const entries = (ctx: TabContext) => studioTabs(ctx).flatMap(tab => tab.groups)
    .filter(group => group.commands.some(c => c.id === "insert-published-page-list"));
  const ctx = { ...context(doc), projectKind: "site" as const, insertElement: add };
  const group = entries(ctx)[0];
  expect(group?.hidden).toBe(true);
  const command = group.commands.find(c => c.id === "insert-published-page-list");
  expect(command?.disabled).toBeUndefined();
  command?.run?.();
  expect(add).toHaveBeenCalledWith("published-page-list");
  for (const invalid of [
    { ...ctx, projectKind: "theme" },
    { ...ctx, projectKind: "plugin" },
    { ...ctx, selected: "part:header/0" },
    { ...ctx, postView: "single" as const },
    { ...ctx, page: undefined },
  ]) {
    expect(entries(invalid).flatMap(g => g.commands).find(c => c.id === "insert-published-page-list")?.disabled).toBeTruthy();
  }
});
