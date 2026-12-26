import { canChangeListLevel, changeListLevel, type ListLevelDirection } from "./listEditing";
import { insertImageText } from "./imageTextModel";
import { advisoryFor, type CapabilityEntry } from "./capabilities";
import { inspectorFieldTab } from "./inspectorCapabilities";
import { lockTools, type ToolLock } from "./paidTools";
import {
  duplicate,
  findFirst,
  getNode,
  insertNear,
  insertable,
  move,
  parentOf,
  parsePath,
  remove,
  spec,
  updatePart,
  addSidebar,
  canAddSidebar,
  setSidebar,
  templateFor,
  pageTitleOf,
  togglePageTitle,
  rowOf,
  updateTokens,
  insert,
  setProp,
  tableAt,
  insertTableRow,
  insertTableColumn,
  removeTableRow,
  removeTableColumn,
  type Doc,
  placeSlideshow,
  areaRow,
  slideshowPlace,
  type SlideshowPlace,
  type DNode,
  type Page,
  type Part,
  type OuterRegion,
  showOuterRegion,
  addPostTemplates,
  canAddPostTemplates,
  type PostView,
  postTemplate,
  primaryLanguage,
} from "./doc";
import { maxColumns } from "./columnWidths";
import type { ColumnSide } from "./columnSelection";
import type { RowSide } from "./adjacentRows";
import type { Command, Group, Tab } from "./Ribbon";
import { containerPlacement } from "./containerPlacement";
import type { IconName } from "./icons";
import type { Panel } from "./panelCatalog";
import { ready } from "./ready";
import { inspectorStyleTab, wholeProps, type InspectorTab } from "./styles";
import { richCommand, richTypes, type RichCommand } from "./richtext";

export type { Panel };

// The ribbon's tabs and commands (docs/STUDIO-RIBBON.md). Working commands
// run now; the rest say which plan item brings them. When a plan item
// lands, its "soon" entries here become working commands.

export type TabContext = {
  projectKind?: string;
  homeCapabilities?: { name: string; capabilities?: readonly CapabilityEntry[] | null };
  doc: Doc;
  latestDoc?: () => Doc | null;
  page: Page | undefined;
  selected: string;
  select: (path: string) => void;
  activateTab?: (id: string) => void;
  viewGroups?: Group[];
  openHeroPatterns?: () => void;
  // What the finished designs are here: to use, to buy, or not to be seen.
  designs?: "locked" | "hidden";
  // The same for the advanced tools, and where a click on a locked one leads.
  tools?: ToolLock;
  openSectionLibrary?: () => void;
  openDividerGallery?: () => void;
  openSectionArrangement?: () => void;
  openShapes?: () => void;
  openTemplateGallery?: () => void;
  showPanel: (p: Panel, focusId?: string, target?: { menuId?: string; partId?: string }) => void;
  edit: (next: Doc, select?: string) => void;
  addPage: () => void;
  deletePage: () => void;
  duplicatePage: () => void;
  insertElement: (type: string, overrides?: Record<string, string>) => void;
  addColumnAt?: (path: string, side: ColumnSide) => void;
  addRowAt?: (path: string, side: RowSide) => void;
  openColumnDistribution?: (row: string, mode: "distribute" | "copy") => void;
  openContainers: (columnsOnly: boolean, anchor?: string) => void;
  openPaste?: (kind: "cells" | "list") => void;
  openListStyles?: (path: string) => void;
  openGridDataConversion?: (path: string, into: "table" | "grid") => void;
  openImageSource?: (anchor: string, fallback: string, type: "image" | "site-logo") => void;
  // R23: the copied element, if any; copy the selection; paste after it.
  clipboard: DNode | null;
  copy: () => void;
  paste: () => void;
  pasteAfter?: () => void;
  // R23: keep the selection in the library; open the library to insert.
  saveToLibrary: () => void;
  openLibrary: () => void;
  // S7: the post template on the canvas ("" for the open page).
  postView: PostView;
  setPostView: (v: PostView) => void;
};

const soon = (id: string, label: string, icon: IconName, item: string, keywords?: string): Command => ({
  id,
  label,
  icon,
  unavailable: item,
  keywords,
});



// Keep a region's wrapper when it accepts the child. A specialized first
// container (e.g. a list of social links) is not a wrapper for other blocks.
function regionTarget(doc: Doc, part: Part, childType: string): string {
  const scope = `part:${part.id}`;
  const first = part.nodes?.[0];
  return first && spec(first.type)?.container && insertable(doc, "part", first.type).some((item) => item.type === childType)
    ? `${scope}/0`
    : scope;
}

// s5 offers an S5 command once both targets compile S5 (ready.ts); until
// then it shows, unavailable, with the wave that brings it.
const gate = (on: boolean, wave: string, batch: string, c: Command): Command =>
  on ? c : soon(c.id, c.label, c.icon, `${wave} · ${batch}, waiting for the targets`, c.keywords);
const s5 = (on: boolean, wave: string, c: Command): Command => gate(on, wave, "S5", c);
const s6b = (wave: string, c: Command): Command => gate(ready.s6b, wave, "S6b", c);
const s7 = (c: Command): Command => gate(ready.s7, "R19", "S7", c);

// ---- Posts (S7, R19; atlas screens 24, 30) ----------------------------------

const postFieldTypes = [
  "post-title",
  "post-date",
  "post-author",
  "post-categories",
  "post-excerpt",
  "post-image",
  "post-read-more",
];

// postInsert adds a post node to the post template on the canvas: post
// fields go into its list of posts on the Posts template (that is where
// they mean one post), next to the selection when it is inside.
function postInsert(ctx: TabContext, type: string, label: string, icon: IconName, keywords: string, small = false): Command {
  const view = ctx.postView;
  const tpl = view ? ctx.doc.templates?.find((t) => t.id === view) : undefined;
  let into = tpl ? `template:${tpl.id}` : "";
  let anchor = into && ctx.selected.startsWith(into + "/") ? ctx.selected : "";
  let why: string | undefined = !view
    ? "Open a posts page or post from the Posts tab first"
    : !tpl
      ? "Add the post templates first"
      : undefined;
  if (!why && view === "archive" && postFieldTypes.includes(type)) {
    const list = findFirst(ctx.doc, into, "post-list");
    if (!list) why = "Add a post list first";
    else {
      if (!anchor.startsWith(list + "/")) anchor = "";
      into = list;
    }
  }
  return s7({
    id: `post-add-${type}`,
    label,
    icon,
    small,
    keywords: `post blog ${keywords}`,
    disabled: why,
    capability: advisoryFor(ctx.homeCapabilities, "node." + type),
    run: () => {
      const node = spec(type)?.make(ctx.doc);
      const r = node ? insertNear(ctx.doc, anchor, into, node) : null;
      if (r) ctx.edit(r.doc, r.path);
    },
  });
}

// megaCmd turns the header menu's submenus into mega panels (atlas Menu ›
// Layout › Mega), or back to drop-downs.
function megaCmd(ctx: TabContext): Command {
  const header = regionPart(ctx, "header");
  const menu = header ? findFirst(ctx.doc, `part:${header.id}`, "menu") : "";
  const on = !!menu && getNode(ctx.doc, menu)?.props?.submenu === "mega";
  return s7({
    id: "menu-mega",
    label: "Mega menu",
    icon: "mega",
    keywords: "wide panel columns submenu layout",
    pressed: on,
    disabled: menu ? undefined : "The header has no menu",
    run: () => ctx.edit(setProp(ctx.doc, menu, "submenu", on ? "" : "mega"), menu),
  });
}

// postGroups: templates, lists and individual post fields.
function postGroups(ctx: TabContext): Group[] {
  const canAdd = canAddPostTemplates(ctx.doc);
  const both = ["single", "archive"].every((id) => ctx.doc.templates?.some((t) => t.id === id));
  const view = (v: "archive" | "single", id: string, label: string, icon: IconName, keywords: string): Command =>
    s7({
      id,
      label,
      icon,
      keywords: `blog ${keywords}`,
      pressed: ctx.postView === v,
      disabled: ctx.page ? undefined : "Add a page first",
      run: () => ctx.setPostView(ctx.postView === v ? "" : v),
    });
  return [
    {
      label: "Posts",
      commands: [
        s7({
          id: "post-templates",
          label: "Post templates",
          icon: "template",
          keywords: "blog single archive add posts layout",
          disabled: canAdd ? undefined : both ? "The design has both post templates" : "No index or page template to start from",
          run: () => {
            const added = addPostTemplates(ctx.doc);
            if (!added) return;
            ctx.edit(added);
            ctx.setPostView("archive");
          },
        }),
        view("archive", "post-view-archive", "Posts page", "posts", "archive list category"),
        view("single", "post-view-single", "One post", "post", "single article"),
      ],
    },
    {
      label: "Post list",
      commands: [
        postInsert(ctx, "post-list", "Post list", "posts", "loop grid featured"),
        postInsert(ctx, "pagination", "Pagination", "pagination", "pages next previous numbers"),
        postInsert(ctx, "breadcrumbs", "Breadcrumbs", "breadcrumbs", "trail path"),
      ],
    },
    {
      label: "Post fields",
      commands: [
        postInsert(ctx, "post-title", "Title", "title", "heading name", true),
        postInsert(ctx, "post-date", "Date", "calendar", "metadata published", true),
        postInsert(ctx, "post-author", "Author", "author", "metadata writer", true),
        postInsert(ctx, "post-categories", "Categories", "tag", "metadata tags", true),
        postInsert(ctx, "post-excerpt", "Excerpt", "paragraph", "summary", true),
        postInsert(ctx, "post-image", "Featured image", "image", "thumbnail picture", true),
        postInsert(ctx, "post-read-more", "Read more", "readMore", "continue link", true),
      ],
    },
  ];
}

// siteCmd opens Website settings at one of its fields (R15).
const siteCmd = (ctx: TabContext, id: string, label: string, icon: IconName, field: string, keywords: string): Command =>
  s5(ready.siteSettings, "R15", {
    id,
    label,
    icon,
    keywords,
    run: () => ctx.showPanel("site", field),
  });

// bodyCmd opens Page background at one of the body's style fields.
const bodyCmd = (ctx: TabContext, id: string, label: string, icon: IconName, prop: string, small = true): Command =>
  s5(ready.regionDepth, "R16", {
    id,
    label,
    icon,
    small,
    keywords: `page body ${prop}`,
    run: () => ctx.showPanel("page-background", `body-${prop}`),
  });

// selectIn selects the first node of a type in a site region, or is
// disabled with the reason when there is none.
function selectIn(ctx: TabContext, id: string, label: string, icon: IconName, area: "header" | "footer", type?: string): Command {
  const part = regionPart(ctx, area);
  const path = !part ? "" : type && type !== area ? findFirst(ctx.doc, `part:${part.id}`, type) :
    part.nodes?.length ? `part:${part.id}/0` : "";
  return {
    id,
    label,
    icon,
    action: label.startsWith("Select ") ? undefined : "select",
    run: () => ctx.select(path),
    disabled: path
      ? undefined
      : part
        ? `The ${area} has no ${type ? spec(type)?.label.toLowerCase() : "elements"}`
        : `This design has no ${area}`,
    pressed: !!path && ctx.selected === path,
  };
}

// placeCmd selects the region's element of a type, or adds one after the
// first anchor type found there (or at the end of the region's first
// container), so a header or footer feature is one click either way.
export function placeCmd(
  ctx: TabContext,
  id: string,
  label: string,
  icon: IconName,
  area: "header" | "footer",
  type: string,
  anchors: string[],
  keywords?: string,
): Command {
  const part = regionPart(ctx, area);
  const scope = part ? `part:${part.id}` : "";
  const found = part ? findFirst(ctx.doc, scope, type) : "";
  return {
    id,
    label,
    icon,
    keywords,
    action: found ? "select" : "add",
    capability: found ? undefined : advisoryFor(ctx.homeCapabilities, "node." + type),
    pressed: !!found && ctx.selected === found,
    disabled: part ? undefined : `This design has no ${area}`,
    run: () => {
      if (found) return ctx.select(found);
      const make = spec(type)?.make;
      if (!part || !make) return;
      const anchor = anchors.map((a) => findFirst(ctx.doc, scope, a)).find(Boolean) ?? "";
      const fallback = regionTarget(ctx.doc, part, type);
      const r = insertNear(ctx.doc, anchor, fallback, make(ctx.doc));
      if (r) ctx.edit(r.doc, r.path);
    },
  };
}

// Element-only commands stay in the narrow Inspector, but open the
// relevant tab before focusing a field.
const selectInspectorTab = (tab: InspectorTab) => {
  const button = document.querySelector<HTMLButtonElement>(`.inspector [data-inspector-tab="${tab}"]`);
  if (button?.getAttribute("aria-selected") === "false") button.click();
};

// The inspector's own code loads with the first selection, so on a slow
// computer the field can take a moment to appear.
const focusInspectorField = (id: string, tab: InspectorTab = "content", frames = 60) => {
  selectInspectorTab(tab);
  requestAnimationFrame(() => {
    const field = document.getElementById(id);
    if (!field && frames > 0) return focusInspectorField(id, tab, frames - 1);
    const fold = field?.closest?.("details");
    if (fold && !fold.open) {
      fold.open = true;
      requestAnimationFrame(() => document.getElementById(id)?.focus());
    } else {
      field?.focus();
    }
  });
};

// fieldCmd selects the region's element of a type and puts the cursor in
// one of its inspector fields.
function fieldCmd(
  ctx: TabContext,
  id: string,
  label: string,
  icon: IconName,
  area: "header" | "footer",
  type: string,
  field: string,
  keywords?: string,
): Command {
  const base = selectIn(ctx, id, label, icon, area, type);
  return {
    ...base,
    action: undefined,
    keywords,
    pressed: undefined,
    run: () => {
      base.run?.();
      requestAnimationFrame(() => focusInspectorField(`f-${field}`, ready.boxStyles ? inspectorFieldTab(type, field) : "content"));
    },
  };
}

// slideshowField opens a field of the selected slideshow, or the page's
// first one.
function slideshowField(ctx: TabContext, id: string, label: string, icon: IconName, field: string, keywords: string): Command {
  const path = slideshowPath(ctx);
  return {
    id,
    label,
    icon,
    keywords,
    disabled: path ? undefined : "Add a slideshow first",
    run: () => {
      ctx.select(path);
      requestAnimationFrame(() => focusInspectorField(`f-${field}`, ready.boxStyles ? inspectorFieldTab("slideshow", field) : "content"));
    },
  };
}

type Region = "header" | "footer" | "slideshow" | "menu";

// regionSpot says where a new element goes in a region: next to the
// selection when it is inside the region, else at the end of the region's
// first container (the explicitly selected slide for a slideshow; after the
// menu for the menu).
function regionSpot(ctx: TabContext, region: Region, type: string): { anchor: string; into: string; why?: string } {
  const inside = (scope: string) => (ctx.selected === scope || ctx.selected.startsWith(scope + "/") ? ctx.selected : "");
  if (region === "slideshow") {
    const ss = slideshowPath(ctx);
    if (!ss) return { anchor: "", into: "", why: "Add a slideshow first" };
    const slides = getNode(ctx.doc, ss)?.children ?? [];
    if (!slides.length) return { anchor: "", into: "", why: "Add a slide first" };
    const sel = inside(ss);
    if (!sel || sel === ss) return { anchor: "", into: "", why: "Use Manage slides to edit a slide" };
    const slide = ss + "/" + sel.slice(ss.length + 1).split("/")[0];
    return { anchor: sel === slide ? "" : sel, into: slide };
  }
  const part = regionPart(ctx, region === "menu" ? "header" : region);
  if (!part) return { anchor: "", into: "", why: `This design has no ${region === "menu" ? "header" : region}` };
  const scope = `part:${part.id}`;
  const into = regionTarget(ctx.doc, part, type);
  if (region === "menu") {
    const menu = findFirst(ctx.doc, scope, "menu");
    if (!menu) return { anchor: "", into: "", why: "The header has no menu" };
    return { anchor: menu, into };
  }
  return { anchor: inside(scope), into };
}

// addCmd adds a new element of a type to a region (atlas: Image, Text
// Areas, Logo, Video on every region tab) and selects it.
function addCmd(
  ctx: TabContext,
  region: Region,
  id: string,
  label: string,
  icon: IconName,
  type: string,
  keywords: string,
  make?: () => import("./doc").DNode,
): Command {
  const spot = regionSpot(ctx, region, type);
  return {
    id,
    label,
    icon,
    keywords,
    disabled: spot.why,
    capability: advisoryFor(ctx.homeCapabilities, "node." + type),
    run: () => {
      if ((type === "image" || type === "site-logo") && ctx.openImageSource) {
        ctx.openImageSource(spot.anchor, spot.into, type);
        return;
      }
      const node = make ? make() : spec(type)?.make(ctx.doc);
      if (!node) return;
      const r = insertNear(ctx.doc, spot.anchor, spot.into, node);
      if (r) ctx.edit(r.doc, r.path);
    },
  };
}

// regionAdds: the atlas's Image, Text Areas, Logo and Video for a region.
function regionAdds(ctx: TabContext, region: Region, extra: Command[] = []): Group {
  const where = region === "menu" ? "next to the menu" : `in the ${region}`;
  return {
    label: "Add",
    commands: [
      addCmd(ctx, region, `${region}-add-image`, "Image", "image", "image", `foreground picture photo ${where}`),
      addCmd(ctx, region, `${region}-add-text`, "Text area", "paragraph", "paragraph", `text areas words ${where}`),
      ...(region === "slideshow" || region === "menu"
        ? [addCmd(ctx, region, `${region}-add-logo`, "Logo", "logo", "site-logo", `brand ${where}`)]
        : []),
      addCmd(ctx, region, `${region}-add-video`, "Video", "video", "video", `film clip ${where}`),
      ...extra,
    ],
  };
}

const activeTemplate = (ctx: TabContext) =>
  ctx.postView ? postTemplate(ctx.doc, ctx.postView) : templateFor(ctx.doc, ctx.page);

function regionPart(ctx: TabContext, area: "header" | "sidebar" | "footer"): Part | undefined {
  const template = activeTemplate(ctx);
  if (area === "sidebar") return ctx.doc.parts?.find((part) => part.id === template?.sidebar?.part && part.area === area);
  if (!template) return ctx.doc.parts?.find((part) => part.area === area);
  // Parts are reusable. A region shortcut must edit the part the active
  // template actually renders, even if another comes earlier in the file.
  const parts = new Map(ctx.doc.parts?.filter((part) => part.area === area).map((part) => [part.id, part]));
  function visit(nodes: DNode[] | null | undefined): Part | undefined {
    for (const node of nodes ?? []) {
      const part = (node.type === "part" && parts.get(node.props?.ref ?? "")) || visit(node.children);
      if (part) return part;
    }
  }
  return visit(template.nodes);
}

function regionContainerCmd(ctx: TabContext, area: "header" | "footer"): Command {
  const part = regionPart(ctx, area);
  let anchor = "";
  if (part) {
    const scope = `part:${part.id}`;
    anchor = ctx.selected.startsWith(scope + "/") && containerPlacement(ctx.doc, ctx.selected, scope, true) ?
      ctx.selected : regionTarget(ctx.doc, part, "group");
  }
  return {
    id: `${area}-add-container`, label: area === "header" ? "Add in header…" : "Add in footer…", icon: "group", opensDialog: true,
    keywords: `${area} nested layout columns row stack grid`,
    disabled: part ? undefined : `This design has no ${area}`,
    run: () => { if (anchor) ctx.openContainers(false, anchor); },
  };
}

// headerRow is where a header's navigation belongs: its outermost row, next
// to the logo, whatever small box happens to be selected.
function headerRow(doc: Doc, part: Part): string {
  let level = (part.nodes ?? []).map((node, index) => ({ node, path: `part:${part.id}/${index}` }));
  while (level.length) {
    const row = level.find(({ node }) => node.type === "group" && (node.props?.layout === "row" || node.props?.layout === "wrap"));
    if (row) return row.path;
    level = level.flatMap(({ node, path }) => node.type !== "group" ? [] :
      (node.children ?? []).map((child, index) => ({ node: child, path: `${path}/${index}` })));
  }
  return regionTarget(doc, part, "menu");
}

function headerNavigationCmd(ctx: TabContext): Command {
  const h = regionPart(ctx, "header");
  const found = h ? findFirst(ctx.doc, `part:${h.id}`, "menu") : "";
  if (found) return selectIn(ctx, "select-menu", "Select menu", "menu", "header", "menu");
  return {
    id: "add-header-menu", label: "Add header navigation", icon: "menu",
    keywords: "menu navigation header links pages dropdown",
    disabled: h ? undefined : "This design has no header",
    run: async () => {
      if (!h) return;
      let doc = ctx.doc;
      let menuId = doc.menus?.[0]?.id;
      if (!menuId) {
        const { addMenu, addItem } = await import("./menus");
        if (ctx.latestDoc && ctx.latestDoc() !== doc) return;
        const name = primaryLanguage(doc).toLowerCase().startsWith("fr") ? "Navigation principale" : "Main navigation";
        const newMenu = addMenu(doc, name);
        doc = newMenu.doc;
        menuId = newMenu.id;
        for (const page of ctx.doc.pages ?? []) {
          if (page.status === "publish") doc = addItem(doc, menuId, [], { label: page.title, page: page.id });
        }
      }
      const inserted = insert(doc, headerRow(doc, h), { type: "menu", props: { menu: menuId } });
      if (inserted) ctx.edit(inserted.doc, inserted.path);
    },
  };
}

function addHeroCmd(ctx: TabContext): Command {
  return {
    id: "add-hero", label: "Hero section", icon: "group", action: "add",
    keywords: "hero background image video gradient cover overlay container",
    disabled: !ctx.page || ctx.postView ? "Open a page to add a hero" : undefined,
    run: () => {
      if (!ctx.page || ctx.postView) return;
      const hero = insert(ctx.doc, `page:${ctx.page.id}`, {
        type: "group", props: { tag: "section", layout: "constrained", minHeight: "60vh" }, children: [],
      }, 0);
      if (hero) { ctx.edit(hero.doc, hero.path); ctx.select(hero.path); }
    },
  };
}

// sidebarCmds work on the template of the page on screen.
function sidebarCmds(ctx: TabContext): { main: Command[]; placement: Command[] } {
  const tpl = activeTemplate(ctx);
  const side = tpl?.sidebar;
  const none = !tpl ? "Add a page first" : side ? undefined : "Add a sidebar first";
  const canAdd = tpl ? canAddSidebar(ctx.doc, tpl.id) : false;
  const sidePart = side ? `part:${side.part}` : "";
  const main: Command[] = [
    side
      ? {
          id: "sidebar",
          label: "Edit sidebar",
          icon: "sidebar",
          keywords: "add sidebar part",
          run: () => {
            const part = regionPart(ctx, "sidebar");
            ctx.select(part?.nodes?.length ? `${sidePart}/0` : "");
            if (!part?.nodes?.length) ctx.showPanel("sidebar");
          },
        }
      : {
          id: "sidebar",
          label: "Add sidebar",
          icon: "sidebar",
          keywords: "aside column",
          disabled: !tpl ? "Add a page first" : canAdd ? undefined : `The ${tpl.name} template has no content slot`,
          run: () => {
            const next = tpl && canAdd ? addSidebar(ctx.doc, tpl.id) : null;
            if (next) ctx.edit(next, regionBox({ ...ctx, doc: next }, "sidebar"));
          },
        },
  ];
  const placement: Command[] = [
    {
      id: "sidebar-left",
      label: "Left",
      icon: "sidebarLeft",
      disabled: none,
      pressed: side?.side === "left",
      run: () => tpl && ctx.edit(setSidebar(ctx.doc, tpl.id, { side: "left" })),
    },
    {
      id: "sidebar-right",
      label: "Right",
      icon: "sidebar",
      disabled: none,
      pressed: side?.side === "right",
      run: () => tpl && ctx.edit(setSidebar(ctx.doc, tpl.id, { side: "right" })),
    },
    { id: "sidebar-width", label: "Width", icon: "width", disabled: none, run: () => ctx.showPanel("sidebar"), keywords: "size" },
    s5(ready.regionDepth, "R16", {
      id: "sidebar-full",
      label: "Full height",
      icon: "height",
      keywords: "100% height equal to content",
      disabled: none,
      pressed: side?.height === "full",
      run: () => tpl && ctx.edit(setSidebar(ctx.doc, tpl.id, { height: side?.height === "full" ? "" : "full" })),
    }),
  ];
  return { main, placement };
}

// sidebarContent: a vertical menu in the sidebar with its own styles
// (atlas screen 16), and a widget area there.
function sidebarContent(ctx: TabContext): Group {
  const tpl = activeTemplate(ctx);
  const part = regionPart(ctx, "sidebar");
  const scope = part ? `part:${part.id}` : "";
  const menu = scope ? findFirst(ctx.doc, scope, "menu") : "";
  const none = !tpl ? "Add a page first" : part ? undefined : "Add a sidebar first";
  return {
    label: "Content",
    commands: [
      {
        id: "sidebar-menu",
        label: "Sidebar menu",
        action: menu ? "select" : "add",
        icon: "menu",
        keywords: "vertical menu navigation sidebar links",
        disabled: none ?? (ctx.doc.menus?.length ? undefined : "Add a menu first (Menu › Menu items)"),
        pressed: !!menu && ctx.selected === menu,
        run: () => {
          if (menu) return ctx.select(menu);
          const node = { ...spec("menu")!.make(ctx.doc) };
          node.props = { ...node.props, orientation: "vertical", overlay: "never" };
          const into = regionTarget(ctx.doc, part!, "menu");
          const r = insert(ctx.doc, into, node, 0);
          if (r) ctx.edit(r.doc, r.path);
        },
      },
      {
        id: "sidebar-menu-style",
        label: "Menu style",
        icon: "palette",
        small: true,
        keywords: "sidebar menu colours padding border",
        disabled: menu ? undefined : "Add a sidebar menu first",
        run: () => {
          ctx.select(menu);
          requestAnimationFrame(() => requestAnimationFrame(() => focusStyle("background")));
        },
      },
    ],
  };
}

// areaIn adds a widget area at the end of a region's part (atlas: Draw
// Position, as a choice of region).
function areaIn(ctx: TabContext, area: "header" | "sidebar" | "footer"): Command {
  const part = regionPart(ctx, area);
  return {
    id: `area-in-${area}`,
    label: area === "header" ? "In the header" : area === "sidebar" ? "In the sidebar" : "In the footer",
    icon: area === "sidebar" ? "sidebar" : area === "header" ? "header" : "footer",
    small: true,
    keywords: `widget area position ${area}`,
    disabled: part ? undefined : area === "sidebar" ? "Add a sidebar first" : `This design has no ${area}`,
    run: () => {
      if (!part) return;
      const into = regionTarget(ctx.doc, part, "area");
      const r = insert(ctx.doc, into, spec("area")!.make(ctx.doc));
      if (r) ctx.edit(r.doc, r.path);
    },
  };
}

// areaRowCmd adds a row of widget areas next to the selection when it is
// in a part or template, else at the end of the footer.
function areaRowCmd(ctx: TabContext, cells: number): Command {
  const sel = parsePath(ctx.selected);
  const footer = ctx.doc.parts?.find((p) => p.area === "footer");
  const inPart = !!sel && sel.scope !== "page";
  return {
    id: `area-row-${cells}`,
    label: `${cells} cells`,
    icon: "columns",
    small: true,
    keywords: "widget areas row cells module positions",
    disabled: inPart || footer ? undefined : "Select a header, footer or template element first",
    run: () => {
      const node = areaRow(ctx.doc, cells);
      const r = inPart
        ? insertNear(ctx.doc, ctx.selected, `${sel!.scope}:${sel!.id}`, node)
        : insert(ctx.doc, `part:${footer!.id}`, node);
      if (r) ctx.edit(r.doc, r.path);
    },
  };
}

// areaCmd adds a widget area. Areas belong to parts and templates, never
// pages: inside the selection when that is in one, else in the sidebar or
// the footer.
function areaCmd(ctx: TabContext): Command {
  const sel = parsePath(ctx.selected);
  const target =
    sel && sel.scope !== "page"
      ? ctx.selected
      : regionPart(ctx, "sidebar") ?? regionPart(ctx, "footer");
  return {
    id: "widget-area",
    label: "Widget area",
    icon: "part",
    keywords: "widgets region module position",
    disabled: target ? undefined : "Select a header, footer or template element first",
    run: () => {
      const node = spec("area")!.make(ctx.doc);
      const r =
        typeof target === "string"
          ? insertNear(ctx.doc, target, `${sel!.scope}:${sel!.id}`, node)
          : target
            ? insert(ctx.doc, `part:${target.id}`, node)
            : null;
      if (r) ctx.edit(r.doc, r.path);
    },
  };
}

// pageTitleCmd shows or hides the page title in the template of the page
// on screen (the title sits above the content slot).
function pageTitleCmd(ctx: TabContext): Command {
  const tpl = templateFor(ctx.doc, ctx.page);
  return {
    id: "page-title",
    label: "Page title",
    icon: "title",
    keywords: "heading title show hide",
    pressed: !!tpl && !!pageTitleOf(ctx.doc, tpl.id),
    disabled: tpl ? undefined : "Add a page first",
    run: () => {
      const r = tpl && togglePageTitle(ctx.doc, tpl.id);
      if (r) ctx.edit(r.doc, r.path);
    },
  };
}

// The destination follows the active canvas when no element is selected.
function availableContainerTarget(ctx: TabContext) {
  const post = ctx.postView ? postTemplate(ctx.doc, ctx.postView) : undefined;
  const fallback = post ? `template:${post.id}` : ctx.page ? `page:${ctx.page.id}` : "";
  return containerPlacement(ctx.doc, ctx.selected, fallback);
}

function containerCmd(ctx: TabContext): Command {
  return {
    id: "container-add",
    label: "Add container…",
    icon: "group",
    keywords: "add insert group container section row cells columns layout grid conteneur groupe colonnes",
    disabled: availableContainerTarget(ctx) ? undefined : "Add a page first",
    opensDialog: true,
    run: () => ctx.openContainers(false),
  };
}

// Selection and insertion are separate commands.
function rowsCmd(ctx: TabContext): Command {
  const row = ctx.selected ? rowOf(ctx.doc, ctx.selected) : "";
  return {
    id: "rows",
    label: "Select row",
    icon: "rows",
    keywords: "row cells columns layout grid",
    disabled: row ? undefined : "Select a row or one of its cells first",
    run: () => {
      if (!row) return;
      ctx.select(row);
      requestAnimationFrame(() => focusInspectorField("row-layout", "layout"));
    },
  };
}

// stickyCmd keeps the header at the top of the window while the page
// scrolls (Part.sticky).
function stickyCmd(ctx: TabContext): Command {
  const part = regionPart(ctx, "header");
  return {
    id: "sticky",
    label: "Sticky header",
    icon: "pin",
    keywords: "fixed top scroll",
    pressed: !!part?.sticky,
    disabled: part ? undefined : "This design has no header",
    run: () => part && ctx.edit(updatePart(ctx.doc, part.id, { sticky: !part.sticky })),
  };
}

// overlayCmd lays the header over the top of the page (S5, R16).
function overlayCmd(ctx: TabContext): Command {
  const part = regionPart(ctx, "header");
  return s5(ready.regionDepth, "R16", {
    id: "header-overlay",
    label: "Over the slideshow",
    icon: "overlay",
    keywords: "header position transparent hero",
    pressed: !!part?.overlay,
    disabled: part ? undefined : "This design has no header",
    run: () => part && ctx.edit(updatePart(ctx.doc, part.id, { overlay: !part.overlay })),
  });
}

// pasteCmd puts the copied element after the selection, or at the end of
// the page (R23).
const pasteCmd = (ctx: TabContext): Command => ({
  id: "paste",
  label: ctx.clipboard ? `Paste ${spec(ctx.clipboard.type)?.label.toLowerCase() ?? "element"}` : "Paste",
  icon: "upload",
  small: true,
  keywords: "clipboard ctrl+v",
  disabled: !ctx.clipboard ? "Copy an element first" : ctx.page || ctx.selected ? undefined : "Add a page first",
  run: ctx.paste,
});

// Paste goes inside a selected container; this one always goes beside it.
const pasteAfterCmd = (ctx: TabContext): Command => ({
  id: "paste-after", label: "Paste after", icon: "new", small: true, keywords: "clipboard ctrl+shift+v beside below section",
  disabled: ctx.clipboard ? undefined : "Copy an element first",
  run: () => ctx.pasteAfter?.(),
});

const insertCmd = (ctx: TabContext, type: string, icon: IconName): Command => ({
  id: `insert-${type}`,
  label: spec(type)?.label ?? type,
  action: "add",
  capability: advisoryFor(ctx.homeCapabilities, "node." + type),
  icon,
  run: () => ctx.insertElement(type),
  disabled: ctx.page || ctx.selected ? undefined : "Add a page first",
  keywords: "insert add element",
});

// focusStyle opens the selection's style section holding prop and puts the
// cursor in that field (whichever device the editor shows).
function focusStyle(prop: string) {
  selectInspectorTab(inspectorStyleTab(prop));
  const selector = `[id="st-${prop}"], [id^="st-${prop}@"]`;
  const editor = () => document.querySelector<HTMLElement>(".inspector .style-editor");
  const focus = () => {
    // A group's video field appears once Video is chosen behind its content.
    const find = () => editor()?.querySelector<HTMLElement>(selector) ?? editor()?.querySelector<HTMLElement>(`[data-style-prop="${prop}"]`);
    const field = find();
    const details = field?.closest("details");
    if (details && !details.open) details.open = true;
    // Opening fires toggle, which re-renders; focus once that settles.
    requestAnimationFrame(() => {
      const again = find();
      again?.focus();
      again?.scrollIntoView({ block: "nearest" });
    });
  };
  requestAnimationFrame(() => {
    const all = editor()?.querySelector<HTMLButtonElement>('[data-breakpoint="all"][aria-pressed="false"]');
    if (wholeProps.includes(prop) && all) {
      all.click();
      requestAnimationFrame(focus);
    } else {
      focus();
    }
  });
}

const selectStyle = (ctx: TabContext, prop: string) => {
  ctx.select(ctx.selected);
  requestAnimationFrame(() => focusStyle(prop));
};

// boxCmd opens the selection's style editor at a property; until both
// targets compile box styles (ready.boxStyles) it says which plan item
// brings it.
const boxCmd = (ctx: TabContext, id: string, label: string, icon: IconName, prop: string, disabled?: string): Command =>
  ready.boxStyles
    ? { id, label, icon, run: () => selectStyle(ctx, prop), disabled, keywords: "style box" }
    : soon(id, label, icon, "R3 · box styles (waiting for the targets)");

// richCmd applies an inline format to the selected words of the open
// text field; with a site panel open it shows the element's field first.
const richCmd = (ctx: TabContext, id: string, label: string, icon: IconName, cmd: RichCommand): Command => ({
  id,
  label,
  icon,
  keywords: "format inline rich text",
  run: () => {
    if (richCommand(cmd, true)) return;
    const inspector = document.querySelector(".inspector:not([hidden])");
    if (inspector && !inspector.querySelector('[data-inspector-tab="content"][aria-selected="false"]') && richCommand(cmd)) return;
    ctx.select(ctx.selected);
    requestAnimationFrame(() => {
      selectInspectorTab("content");
      requestAnimationFrame(() => richCommand(cmd));
    });
  },
});

function elementGroups(ctx: TabContext): Group[] {
  return [
    {
      label: "Text",
      commands: [
        insertCmd(ctx, "heading", "heading"),
        insertCmd(ctx, "paragraph", "paragraph"),
        insertCmd(ctx, "button", "button"),
        { ...insertCmd(ctx, "choice", "choice"), keywords: "choice option radio toggle monthly one-off amount donation question choix" },
        { ...insertCmd(ctx, "form", "form"), keywords: "form field input signup register volunteer booking enquiry formulaire champ" },
      ],
    },
    {
      label: "Media",
      commands: [
        insertCmd(ctx, "image", "image"),
        insertCmd(ctx, "video", "video"),
        {
          id: "images",
          label: "Images",
          icon: "upload",
          run: () => ctx.showPanel("assets"),
          keywords: "upload assets media pictures logo",
        },
      ],
    },
    {
      label: "Lists and quotes",
      commands: [insertCmd(ctx, "list", "list"), insertCmd(ctx, "description-list", "definitions"), insertCmd(ctx, "download-list", "export"), insertCmd(ctx, "quote", "quote"), {
        id: "paste-list", label: "Paste list", icon: "list", opensDialog: true,
        disabled: ctx.openPaste ? undefined : "Add a page first", run: () => ctx.openPaste?.("list"),
      }],
    },
    {
      label: "List appearance",
      hidden: true,
      commands: [{ ...insertCmd(ctx, "list", "list"), id: "insert-numbered-list", label: "Numbered list",
        run: () => ctx.insertElement("list", { ordered: "true" }) }, {
        ...insertCmd(ctx, "published-page-list", "list"),
        disabled: ctx.projectKind === "site" && ctx.page && !ctx.postView &&
          (!ctx.selected || ctx.selected.startsWith(`page:${ctx.page.id}/`)) ? undefined : "Open a website page",
      }],
    },
    {
      label: "Dividers",
      commands: [
        insertCmd(ctx, "separator", "separator"),
        ...(ctx.openDividerGallery ? [{
          id: "divider-gallery", label: "Dividers gallery", icon: "separator" as const,
          opensDialog: true, keywords: "divider gallery rule ornament section edge spacer separator", run: ctx.openDividerGallery,
        }] : []),
        {
          ...insertCmd(ctx, "separator", "wave"),
          id: "wave-divider", label: "Wave divider", keywords: "section edge full width wavy separator",
          run: () => ctx.insertElement("separator", { style: "wave" }),
        },
      ],
    },
    {
      label: "Details",
      commands: [insertCmd(ctx, "spacer", "spacer"), insertCmd(ctx, "icon", "star")],
    },
    {
      label: "Styles",
      commands: [
        s6b("R18", {
          id: "content-defaults",
          label: "Text and tables",
          icon: "palette",
          keywords: "paragraph quote line separator list table defaults element styles",
          run: () => ctx.showPanel("el-content"),
        }),
        s7({
          id: "post-defaults",
          label: "Posts and widgets",
          icon: "posts",
          keywords: "post title hover meta date author widget title breadcrumbs pagination defaults element styles colours",
          run: () => ctx.showPanel("el-posts"),
        }),
      ],
    },
    {
      label: "Clipboard",
      commands: [{ ...pasteCmd(ctx), small: false }],
    },
  ];
}

function baseTabs(ctx: TabContext): Tab[] {
  const { doc, page, selected } = ctx;
  const node = selected ? getNode(doc, selected) : undefined;
  const p = selected ? parsePath(selected) : null;
  const index = p ? p.indexes[p.indexes.length - 1] : 0;
  const parent = p && p.indexes.length > 1 ? parentOf(selected) : "";
  const nextSibling = p && getNode(doc, `${parentOf(selected)}/${index + 1}`);

  const tabs: Tab[] = [
    {
      id: "general",
      label: "General",
      groups: [
        {
          label: "Colour scheme",
          commands: [
            {
              id: "site-colors",
              label: "Site colours",
              icon: "palette",
              run: () => ctx.showPanel("colors"),
              keywords: "palette theme",
            },
          ],
        },
        {
          label: "Site",
          commands: [
            siteCmd(ctx, "site-title", "Site title", "title", "site-title", "site name rename header browser tab"),
            siteCmd(ctx, "site-settings", "Website settings", "settings", "", "language direction rtl preferences"),
            siteCmd(ctx, "favicon", "Favicon", "logo", "site-icon", "site icon browser tab"),
            siteCmd(ctx, "theme-thumbnail", "Theme thumbnail", "image", "site-thumbnail", "screenshot preview picture"),
          ],
        },
        {
          label: "Typography",
          commands: [
            {
              id: "fonts",
              label: "Fonts",
              icon: "font",
              run: () => ctx.showPanel("fonts"),
              keywords: "typography family line height",
            },
            {
              id: "font-sizes",
              label: "Font sizes",
              icon: "fontSize",
              run: () => ctx.showPanel("sizes"),
              keywords: "typography scale",
            },
          ],
        },
        {
          label: "Layout",
          commands: [
            { id: "widths", label: "Content width", icon: "width", run: () => ctx.showPanel("widths"), keywords: "wide layout" },
            {
              id: "spacing",
              label: "Spacing scale",
              icon: "spacing",
              run: () => ctx.showPanel("spacing"),
              keywords: "padding margin gap sizes",
            },
          ],
        },
        {
          label: "Element defaults",
          commands: [
            {
              id: "el-buttons",
              label: "Buttons",
              icon: "button",
              run: () => ctx.showPanel("el-button"),
              keywords: "defaults hover",
            },
            {
              id: "el-links",
              label: "Links",
              icon: "link",
              run: () => ctx.showPanel("el-link"),
              keywords: "defaults hover menu",
            },
            {
              id: "el-headings",
              label: "Headings",
              icon: "heading",
              run: () => ctx.showPanel("el-heading"),
              keywords: "defaults h1 h2 site title",
            },
          ],
        },
        {
          label: "Advanced code",
          commands: [
            siteCmd(ctx, "custom-css", "Custom CSS", "code", "site-css", "custom stylesheet code"),
            siteCmd(ctx, "custom-js", "Custom JavaScript", "code", "site-js", "custom script code"),
          ],
        },
      ],
    },
    {
      id: "body",
      label: "Body",
      groups: [
        {
          label: "Background",
          commands: [
            {
              id: "body-bg",
              label: "Colour",
              icon: "background",
              run: () => ctx.showPanel("page-colors"),
              keywords: "page background",
            },
            {
              id: "body-image",
              label: "Image",
              icon: "image",
              run: () => {
                ctx.showPanel("page-background", "body-backgroundImage");
              },
              keywords: "page background picture",
            },
            bodyCmd(ctx, "body-fixed", "Fixed", "pin", "backgroundAttachment"),
            bodyCmd(ctx, "body-video", "Video", "video", "backgroundVideo"),
          ],
        },
        {
          label: "Effects",
          commands: [
            bodyCmd(ctx, "body-gradient", "Gradient", "gradient", "gradientFrom", false),
            bodyCmd(ctx, "body-texture", "Texture", "texture", "texture", false),
          ],
        },
        {
          label: "Text",
          commands: [
            {
              id: "body-text",
              label: "Text colour",
              icon: "textColor",
              run: () => ctx.showPanel("page-colors"),
              keywords: "page body",
            },
          ],
        },
        {
          label: "Extras",
          commands: [
            {
              id: "to-top",
              label: "Scroll to top",
              icon: "toTop",
              keywords: "back to top button",
              pressed: !!ctx.doc.tokens.scrollToTop,
              run: () =>
                ctx.edit(
                  updateTokens(ctx.doc, (t) => {
                    if (t.scrollToTop) delete t.scrollToTop;
                    else t.scrollToTop = true;
                  }),
                ),
            },
          ],
        },
      ],
    },
    {
      id: "header",
      label: "Header",
      groups: [
        {
          label: "Edit",
          commands: [selectIn(ctx, "select-header", "Select header", "header", "header")],
        },
        {
          label: "Branding",
          commands: [
            placeCmd(ctx, "logo", "Logo", "logo", "header", "site-logo", ["site-title"], "image brand"),
            selectIn(ctx, "select-site-title", "Site title", "title", "header", "site-title"),
            {
              id: "tagline",
              label: "Tagline",
              icon: "title",
              run: () => ctx.showPanel("tagline"),
              keywords: "description slogan",
            },
          ],
        },
        {
          label: "Social",
          commands: [
            placeCmd(
              ctx,
              "social",
              "Social icons",
              "social",
              "header",
              "social-links",
              ["menu", "site-title"],
              "instagram facebook links",
            ),
          ],
        },
        regionAdds(ctx, "header", [
          s7(
            addCmd(
              ctx,
              "header",
              "header-add-breadcrumbs",
              "Breadcrumbs",
              "breadcrumbs",
              "breadcrumbs",
              "trail path in the header",
            ),
          ),
        ]),
        {
          label: "Behaviour",
          commands: [
            stickyCmd(ctx),
            overlayCmd(ctx),
            {
              id: "header-presets",
              label: "Presets",
              icon: "template",
              keywords: "header layout gallery",
              disabled: regionPart(ctx, "header") ? undefined : "This design has no header",
              run: () => ctx.showPanel("header-presets", undefined, { partId: regionPart(ctx, "header")?.id }),
            },
          ],
        },
      ],
    },
    {
      id: "menu",
      label: "Menu",
      groups: [
        {
          label: "Edit",
          commands: [
            headerNavigationCmd(ctx),
            {
              id: "menu-editor",
              label: "Menu items",
              icon: "submenu",
              run: () => {
                const selectedMenu = getNode(ctx.doc, ctx.selected);
                const menu = selectedMenu?.type === "menu" ? selectedMenu : getNode(ctx.doc, findInHeader(ctx, "menu"));
                ctx.showPanel("menu", undefined, { menuId: menu?.props?.menu, partId: regionPart(ctx, "footer")?.id });
              },
              keywords: "links nest reorder submenu navigation floating links rail",
            },
          ],
        },
        {
          label: "Menu layout",
          commands: [
            fieldCmd(
              ctx,
              "menu-orientation",
              "Orientation",
              "orientation",
              "header",
              "menu",
              "orientation",
              "vertical horizontal",
            ),
            fieldCmd(
              ctx,
              "menu-overlay",
              "Overlay on phones",
              "overlay",
              "header",
              "menu",
              "overlay",
              "mobile hamburger collapse",
            ),
            fieldCmd(ctx, "menu-submenu", "Submenus", "submenu", "header", "menu", "submenu", "dropdown hover click"),
            megaCmd(ctx),
          ],
        },
        {
          label: "Presets",
          commands: [
            {
              id: "menu-presets",
              label: "Presets",
              icon: "template",
              keywords: "menu look bar outline capitals plain",
              run: () => ctx.showPanel("menu-presets"),
            },
            {
              id: "menu-position",
              label: "Position",
              icon: "header",
              keywords: "menu place beside logo centred below header layout",
              disabled: regionPart(ctx, "header") ? undefined : "This design has no header",
              run: () => ctx.showPanel("header-presets", undefined, { partId: regionPart(ctx, "header")?.id }),
            },
          ],
        },
        {
          label: "Style",
          commands: [
            {
              id: "menu-styles",
              label: "Item styles",
              icon: "palette",
              run: () => ctx.showPanel("el-menu"),
              keywords: "links hover defaults",
            },
          ],
        },
        ...(ctx.doc.site?.locales?.length ? [{
          label: "Languages",
          commands: [
            addCmd(ctx, "menu", "menu-language-switcher", "Language switcher", "menu", "language-switcher",
              "visitor language translations localized pages"),
          ],
        }] : []),
        regionAdds(ctx, "menu"),
      ],
    },
    {
      id: "slideshow",
      label: "Slideshow",
      groups: [
        {
          label: "Slides",
          commands: slideshowPath(ctx) ? [{
            id: "select-slideshow", label: "Manage slides", icon: "slides", tip: "studio.slideEditingTip",
            run: () => { ctx.select(slideshowPath(ctx)); requestAnimationFrame(() => selectInspectorTab("content")); },
          }] : [openComponentsTab(ctx, "slideshow")],
        },
        {
          label: "Playback",
          commands: [
            slideshowField(ctx, "slide-transition", "Transition", "transition", "transition", "fade slide effect"),
            slideshowField(ctx, "slide-timing", "Timing", "timer", "interval", "autoplay seconds speed"),
          ],
        },
        {
          label: "Navigation",
          commands: [
            slideshowField(ctx, "slide-nav", "Navigation", "slides", ready.boxStyles ? "arrowPlacement" : "arrows", "navigation controls arrows indicators dots arrows and dots flèches et points"),
          ],
        },
        slideshowPosition(ctx),
        regionAdds(ctx, "slideshow"),
      ],
    },
    {
      id: "content",
      label: "Insert",
      groups: [
        {
          label: "Pages",
          commands: [
            {
              id: "add-page",
              label: "Add page",
              icon: "pageAdd",
              run: ctx.addPage,
              keywords: "new",
            },
            {
              id: "duplicate-page",
              label: "Duplicate page",
              icon: "duplicate",
              run: ctx.duplicatePage,
              keywords: "copy clone translation language version",
              disabled: page ? undefined : "No page is open",
            },
            {
              id: "page-settings", tip: "studio.ribbonPageSettingsTip",
              label: "Page settings",
              icon: "settings",
              run: () => ctx.showPanel("page-settings"),
              disabled: page ? undefined : "No page is open",
            },
            {
              id: "delete-page",
              label: "Delete page",
              icon: "pageRemove",
              run: ctx.deletePage,
              disabled: !page ? "No page is open" : page.home ? "The home page cannot be deleted" : undefined,
            },
          ],
        },
        {
          label: "Structure",
          commands: [
            {
              id: "templates-parts",
              label: "Templates and parts",
              icon: "template",
              keywords: "outline tree nodes header footer layout",
              run: () => ctx.showPanel("structure"),
            },
            ...(ctx.openTemplateGallery ? [{
              id: "template-gallery", label: "Template gallery…", icon: "template" as const,
              keywords: "choose page layout sketch preview templates design", opensDialog: true, run: ctx.openTemplateGallery,
            }] : []),
          ],
        },
        {
          label: "Page layout",
          commands: [
            pageTitleCmd(ctx),
            {
              id: "page-template", tip: "studio.ribbonLayoutTip",
              label: "Template",
              icon: "template",
              run: () => ctx.showPanel("page-settings", "pg-template"),
              disabled: page ? undefined : "No page is open",
              keywords: "layout page template",
            },
          ],
        },
      ],
    },
    {
      id: "sidebar",
      label: "Sidebar",
      groups: [
        {
          label: "Sidebar",
          commands: regionPart(ctx, "sidebar") ? sidebarCmds(ctx).main : [openComponentsTab(ctx, "sidebar")],
        },
        {
          label: "Placement",
          commands: [...sidebarCmds(ctx).placement],
        },
        sidebarContent(ctx),
      ],
    },
    {
      id: "footer",
      label: "Footer",
      groups: [
        {
          label: "Edit",
          commands: [selectIn(ctx, "select-footer", "Select footer", "footer", "footer")],
        },
        {
          label: "Content",
          commands: [
            placeCmd(ctx, "copyright", "Copyright", "copyright", "footer", "copyright", ["paragraph", "menu"], "year holder"),
            placeCmd(
              ctx,
              "footer-social",
              "Social icons",
              "social",
              "footer",
              "social-links",
              ["copyright", "paragraph"],
              "instagram facebook links",
            ),
            addCmd(ctx, "footer", "footer-credit", "Credit", "link", "paragraph", "designed by text link author", () => ({
              type: "paragraph",
              props: { text: "Designed by your name", rich: 'Designed by <a href="https://example.com">your name</a>' },
            })),
          ],
        },
        regionAdds(ctx, "footer"),
        {
          label: "Presets",
          commands: [
            {
              id: "footer-presets",
              label: "Presets",
              icon: "template",
              keywords: "footer layout gallery",
              disabled: regionPart(ctx, "footer") ? undefined : "This design has no footer",
              run: () => ctx.showPanel("footer-presets", undefined, { partId: regionPart(ctx, "footer")?.id }),
            },
          ],
        },
      ],
    },
  ];

  if (node && p) {
    const tableSelection = tableAt(doc, selected);
    const insideTable = !!tableSelection && tableSelection.row >= 0;
    const stylePath = node.type === "list" ? selected :
      node.type === "list-item" && parent && getNode(doc, parent)?.type === "list" ? parent : "";
    tabs.push({
      id: "format",
      label: "Format",
      contextual: true,
      contextRelevant: !insideTable,
      groups: [
        ...(node.type === "list-item" ? [{
          label: "List nesting",
          commands: (["indent", "outdent"] as const).map((direction: ListLevelDirection): Command => ({
            id: `list-item-${direction}`,
            label: direction === "indent" ? "Indent list item" : "Outdent list item",
            icon: direction === "indent" ? "forward" : "back",
            disabled: canChangeListLevel(doc, selected, direction) ? undefined : "Choose a valid list level",
            run: () => {
              const result = changeListLevel(doc, selected, direction);
              if (result) ctx.edit(result.doc, result.path);
            },
          })),
        }] : []),
        ...(stylePath && ctx.openListStyles ? [{
          label: "List appearance",
          commands: [{ id: "list-styles", label: "List styles", icon: "list", small: true, opensDialog: true,
            keywords: "save apply markers numbers appearance", run: () => ctx.openListStyles?.(stylePath) } as Command],
        }] : []),
        {
          label: "Arrange",
          commands: [
            {
              id: "move-up",
              label: "Move up",
              icon: "up",
              run: () => ctx.edit(...flip(move(doc, selected, -1))),
              disabled: index === 0 ? "Already first" : undefined,
            },
            {
              id: "move-down",
              label: "Move down",
              icon: "down",
              run: () => {
                if (nextSibling) ctx.edit(...flip(move(doc, selected, 1)));
              },
              disabled: nextSibling ? undefined : "Already last",
            },
            {
              id: "duplicate",
              label: "Duplicate",
              icon: "duplicate",
              run: () => {
                const r = duplicate(doc, selected);
                if (r) ctx.edit(r.doc, r.path);
              },
            },
            ...(node.type === "columns" ? [{
              id: "duplicate-empty",
              label: "Duplicate empty row",
              icon: "duplicate" as const,
              run: () => {
                const r = duplicate(doc, selected, true);
                if (r) ctx.edit(r.doc, r.path);
              },
            }] : []),
            {
              id: "delete",
              label: "Delete",
              icon: "trash",
              run: () => ctx.edit(remove(doc, selected), ""),
            },
            {
              id: "select-parent",
              label: "Select parent",
              icon: "select",
              run: () => ctx.select(parent),
              disabled: parent ? undefined : "Top level",
            },
          ],
        },
        {
          label: "Clipboard",
          commands: [
            { id: "copy", label: "Copy", icon: "duplicate", small: true, keywords: "clipboard ctrl+c", run: ctx.copy },
            pasteCmd(ctx),
            pasteAfterCmd(ctx),
            {
              id: "paste-look", label: "Paste look", icon: "textColor", small: true,
              keywords: "style format painter copy appearance colours border font",
              disabled: ctx.clipboard ? undefined : "Copy an element first",
              run: async () => {
                const from = ctx.clipboard;
                if (!from) return;
                const { pasteLookLatest } = await import("./pasteLook");
                const next = pasteLookLatest(ctx.latestDoc?.() ?? doc, doc, selected, from);
                if (next) ctx.edit(next, selected);
              },
            },
            {
              id: "library-save",
              label: "Save to library…",
              icon: "library",
              small: true,
              keywords: "bookmark reuse section",
              run: ctx.saveToLibrary,
            },
          ],
        },
        {
          label: "Motion and links",
          commands: [
            s6b("R18", {
              id: "rotate",
              label: "Rotate",
              icon: "orientation",
              small: true,
              keywords: "angle tilt",
              run: () => selectStyle(ctx, "rotate"),
            }),
            s6b("R18", {
              id: "entrance",
              label: "Entrance",
              icon: "transition",
              small: true,
              keywords: "animation effect fade rise zoom",
              run: () => selectStyle(ctx, "animation"),
            }),
            s6b("R21", {
              id: "anchor",
              label: "Anchor",
              icon: "link",
              small: true,
              keywords: "one page section id #",
              run: () => { ctx.select(ctx.selected); focusInspectorField("f-anchor"); },
            }),
          ],
        },
        {
          label: "Box",
          commands: [
            boxCmd(ctx, "box-bg", "Background", "background", "background"),
            boxCmd(ctx, "box-padding", "Padding", "padding", "padding"),
            boxCmd(ctx, "box-margin", "Margin", "margin", "margin"),
            boxCmd(ctx, "box-border", "Border", "border", "borderWidth"),
            boxCmd(ctx, "box-radius", "Corners", "radius", "borderRadius"),
            boxCmd(ctx, "box-shadow", "Shadow", "shadow", "shadow"),
            boxCmd(ctx, "box-height", "Min height", "height", "minHeight"),
          ],
        },
        {
          label: "Per device",
          commands: [
            ready.boxStyles
              ? {
                  id: "box-devices", tip: "studio.ribbonDeviceStylesTip",
                  label: "Responsive styles",
                  icon: "tablet",
                  keywords: "responsive breakpoint hide show",
                  run: () => {
                    ctx.select(ctx.selected);
                    requestAnimationFrame(() => {
                      selectInspectorTab("layout");
                      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(
                        '.inspector .style-editor [data-breakpoint][aria-pressed="true"]',
                      )?.focus());
                    });
                  },
                }
              : soon("box-devices", "Responsive styles", "tablet", "R3 · box styles (waiting for the targets)"),
            boxCmd(ctx, "box-hidden", "Show or hide", "hidden", "hidden"),
          ],
        },
      ],
    });
    if (richTypes.has(node.type)) {
      tabs.push({
        id: "editor",
        label: "Editor",
        contextual: true,
        contextRelevant: !insideTable,
        groups: [
          {
            label: "Inline",
            commands: [
              richCmd(ctx, "bold", "Bold", "bold", "bold"),
              richCmd(ctx, "italic", "Italic", "italic", "italic"),
              richCmd(ctx, "inline-link", "Link", "link", "link"),
              richCmd(ctx, "inline-code", "Code", "code", "code"),
              richCmd(ctx, "line-break", "Line break", "lineBreak", "line-break"),
            ],
          },
          {
            label: "Text effects",
            commands: [
              { ...richCmd(ctx, "underline", "Underline", "underline", "underline"), small: true },
              { ...richCmd(ctx, "strike", "Strike", "strike", "strike"), small: true },
              { ...richCmd(ctx, "highlight", "Highlight", "highlight", "highlight"), small: true },
              { ...richCmd(ctx, "subscript", "Subscript", "subscript", "subscript"), small: true },
              { ...richCmd(ctx, "superscript", "Superscript", "superscript", "superscript"), small: true },
              { ...richCmd(ctx, "inline-colour", "Colour of words", "textColor", "colour"), small: true },
              { ...richCmd(ctx, "inline-words", "Font of words", "font", "words"), small: true },
            ],
          },
          {
            label: "Paragraph",
            commands: (["left", "center", "right"] as const).map((a) => alignCmd(ctx, node.props?.textAlign ?? "", a)),
          },
          {
            label: "Font",
            commands: [
              { id: "text-size", label: "Size", icon: "font", keywords: "font size", run: () => selectStyle(ctx, "fontSize") },
              {
                id: "text-colour",
                label: "Colour",
                icon: "textColor",
                keywords: "font colour color",
                run: () => selectStyle(ctx, "color"),
              },
              {
                id: "text-weight",
                label: "Weight",
                icon: "bold",
                keywords: "font weight",
                small: true,
                run: () => selectStyle(ctx, "fontWeight"),
              },
              { id: "text-line", label: "Line height", icon: "height", small: true, run: () => selectStyle(ctx, "lineHeight") },
              {
                id: "text-case",
                label: "Case",
                icon: "title",
                small: true,
                keywords: "uppercase",
                run: () => selectStyle(ctx, "textTransform"),
              },
            ],
          },
        ],
      });
    }
    if (tableSelection) tabs.push(tableDesignTab(ctx, tableSelection.table),
      { ...tableTab(ctx, tableSelection), contextRelevant: insideTable });
  }
  // Keep stable contextual tab IDs for the command finder. The ribbon
  // displays them only when the current element supports their controls.
  const contextual = [
    ["format", "Format", "Select an element to use formatting controls."],
    ["editor", "Editor", "Select a text element to use text editing controls."],
    ["table-design", "Table Design", "Select a table or a cell to use table controls."],
    ["table", "Table Layout", "Select a table or a cell to use table controls."],
  ] as const;
  const available = new Map(tabs.filter((tab) => tab.contextual).map((tab) => [tab.id, tab]));
  return [...tabs.filter((tab) => !tab.contextual), ...contextual.map(([id, label, empty]) =>
    available.get(id) ?? { id, label, contextual: true, contextRelevant: false, empty, groups: [] })];
}

// alignCmd sets the selected text's alignment; pressing it again clears it.
function alignCmd(ctx: TabContext, current: string, a: "left" | "center" | "right"): Command {
  const label = { left: "Align left", center: "Centre", right: "Align right" }[a];
  const icon = ({ left: "alignLeft", center: "alignCenter", right: "alignRight" } as const)[a];
  return {
    id: `align-${a}`,
    label,
    icon,
    small: true,
    keywords: "alignment justify paragraph",
    pressed: current === a,
    run: () => ctx.edit(setProp(ctx.doc, ctx.selected, "textAlign", current === a ? "" : a), ctx.selected),
  };
}

// Formatting and table semantics act on the whole table without losing
// a selected cell. Detailed fields open only when explicitly requested.
function tableDesignTab(ctx: TabContext, path: string): Tab {
  const header = getNode(ctx.doc, path)?.props?.header === "true";
  const style = (prop: string) => {
    ctx.select(path);
    requestAnimationFrame(() => focusStyle(prop));
  };
  return {
    id: "table-design", label: "Table Design", contextual: true,
    groups: [
      { label: "Table options", commands: [
        { id: "table-header-row", label: "Header row", icon: "header", pressed: header,
          run: () => ctx.edit(setProp(ctx.doc, path, "header", header ? "" : "true"), ctx.selected) },
        { id: "table-caption", label: "Caption", icon: "paragraph",
          run: () => { ctx.select(path); requestAnimationFrame(() => focusInspectorField("f-caption")); } },
      ] },
      { label: "Table appearance", commands: [
        { id: "table-background", label: "Background", icon: "background", run: () => style("background") },
        { id: "table-border", label: "Borders", icon: "border", run: () => style("borderWidth") },
      ] },
    ],
  };
}

// tableTab: rows and columns of the selected table (atlas Editor › Insert).
function tableTab(ctx: TabContext, t: { table: string; row: number; col: number }): Tab {
  const inRow = t.row >= 0;
  const inCell = t.col >= 0;
  const pick = (r: { doc: Doc; path: string } | null) => r && ctx.edit(r.doc, r.path);
  const rows = getNode(ctx.doc, t.table)?.children?.length ?? 0;
  const cols = Math.max(0, ...(getNode(ctx.doc, t.table)?.children ?? []).map((r) => r.children?.length ?? 0));
  const noRow = "Select a cell or a row first";
  const noCell = "Select a cell first";
  return {
    id: "table",
    label: "Table Layout",
    contextual: true,
    groups: [
      {
        label: "Rows",
        commands: [
          {
            id: "row-above",
            label: "Insert row above",
            icon: "rowAbove",
            small: true,
            disabled: inRow ? undefined : noRow,
            run: () => pick(insertTableRow(ctx.doc, t.table, t.row)),
          },
          {
            id: "row-below",
            label: "Insert row below",
            icon: "rowBelow",
            small: true,
            disabled: inRow ? undefined : noRow,
            run: () => pick(insertTableRow(ctx.doc, t.table, t.row + 1)),
          },
          {
            id: "row-remove",
            label: "Remove row",
            icon: "rowRemove",
            small: true,
            disabled: !inRow ? noRow : rows < 2 ? "A table keeps at least one row" : undefined,
            run: () => {
              const d = removeTableRow(ctx.doc, t.table, t.row);
              if (d) ctx.edit(d, `${t.table}/${Math.max(0, t.row - 1)}/${Math.max(0, t.col)}`);
            },
          },
        ],
      },
      {
        label: "Columns",
        commands: [
          {
            id: "col-left",
            label: "Insert column left",
            icon: "colLeft",
            small: true,
            disabled: inCell ? undefined : noCell,
            run: () => pick(insertTableColumn(ctx.doc, t.table, t.col, t.row)),
          },
          {
            id: "col-right",
            label: "Insert column right",
            icon: "colRight",
            small: true,
            disabled: inCell ? undefined : noCell,
            run: () => pick(insertTableColumn(ctx.doc, t.table, t.col + 1, t.row)),
          },
          {
            id: "col-remove",
            label: "Remove column",
            icon: "colRemove",
            small: true,
            disabled: !inCell ? noCell : cols < 2 ? "A table keeps at least one column" : undefined,
            run: () => {
              const d = removeTableColumn(ctx.doc, t.table, t.col);
              if (d) ctx.edit(d, `${t.table}/${t.row}/${Math.max(0, t.col - 1)}`);
            },
          },
        ],
      },
      {
        label: "Table",
        commands: [
          {
            id: "select-table",
            label: "Select table",
            icon: "table",
            run: () => ctx.select(t.table),
            pressed: ctx.selected === t.table,
          },
          {
            id: "table-to-layout-grid",
            label: "Convert to layout grid",
            icon: "table",
            opensDialog: true,
            run: () => ctx.openGridDataConversion?.(t.table, "grid"),
          },
        ],
      },
    ],
  };
}

const flip = (r: { doc: Doc; path: string }): [Doc, string] => [r.doc, r.path];

// regionStyle gives a region tab TemplateToaster's Background, Layout and
// Effects groups. Each command selects the region's box (path) and opens
// that style field in the inspector; none says why when there is no box.
function regionStyle(ctx: TabContext, region: string, path: string, none: string): Group[] {
  const cmd = (id: string, label: string, icon: IconName, prop: string, small = true): Command => ({
    id: `${region}-box-${id}`,
    label,
    icon,
    small,
    keywords: `${region} style ${prop}`,
    disabled: !path ? none : wholeProps.includes(prop) && !spec(getNode(ctx.doc, path)?.type ?? "")?.container
      ? "Background video needs a container" : undefined,
    run: () => {
      ctx.select(path);
      requestAnimationFrame(() => requestAnimationFrame(() => focusStyle(prop)));
    },
  });
  return [
    {
      label: "Background",
      commands: [
        cmd("bg", "Background", "background", "background", false),
        s5(ready.regionDepth, "R16", cmd("video", "Video", "video", "backgroundVideo")),
        s5(ready.regionDepth, "R16", cmd("fixed", "Fixed image", "pin", "backgroundAttachment")),
      ],
    },
    {
      label: "Layout",
      commands: [
        cmd("height", "Height", "height", "minHeight"),
        cmd("width", "Width", "width", "maxWidth"),
        cmd("padding", "Padding", "padding", "padding"),
        cmd("margin", "Margin", "margin", "margin"),
      ],
    },
    {
      label: "Effects",
      commands: [
        cmd("border", "Border", "border", "borderWidth"),
        cmd("corners", "Corners", "radius", "borderRadius"),
        cmd("shadow", "Shadow", "shadow", "shadow"),
        s5(ready.regionDepth, "R16", cmd("gradient", "Gradient", "gradient", "gradientFrom")),
        s5(ready.regionDepth, "R16", cmd("texture", "Texture", "texture", "texture")),
      ],
    },
    // Typography (atlas: Footer › Typography): the region's text, which
    // its elements inherit unless they set their own.
    ...(region === "footer" || region === "header"
      ? [
          {
            label: "Typography",
            commands: [
              cmd("font", "Font", "font", "fontFamily"),
              cmd("size", "Size", "spacing", "fontSize"),
              cmd("colour", "Text colour", "textColor", "color"),
              cmd("weight", "Weight", "bold", "fontWeight"),
            ],
          },
        ]
      : []),
  ];
}

// regionBox is the path of a part's outer box ("part:header/0"), or "".
const regionBox = (ctx: TabContext, area: "header" | "sidebar" | "footer"): string => {
  const part = regionPart(ctx, area);
  return part?.nodes?.length ? `part:${part.id}/0` : "";
};

// containerPath is the content slot of the page's template: the box that
// holds every page's own elements (TemplateToaster's Container).
const containerPath = (ctx: TabContext): string => {
  const tpl = templateFor(ctx.doc, ctx.page);
  return tpl ? findFirst(ctx.doc, `template:${tpl.id}`, "content") : "";
};

// slideshowPath is the selected slideshow, or the first on the page.
function slideshowPath(ctx: TabContext): string {
  for (let p = ctx.selected; p; p = parsePath(p)!.indexes.length > 1 ? parentOf(p) : "")
    if (getNode(ctx.doc, p)?.type === "slideshow") return p;
  return (ctx.page ? findFirst(ctx.doc, `page:${ctx.page.id}`, "slideshow") : "") || findInHeader(ctx, "slideshow");
}

// slideshowPosition puts the slideshow at the top of the page on screen,
// or in the header so every page shows it (atlas: Position).
function slideshowPosition(ctx: TabContext): Group {
  const path = slideshowPath(ctx);
  const headerId = regionPart(ctx, "header")?.id ?? "";
  const at = slideshowPlace(ctx.doc, path, ctx.page?.id ?? "", headerId);
  const place = (where: SlideshowPlace) => () => {
    const r = placeSlideshow(ctx.doc, path, where, ctx.page?.id ?? "", headerId);
    if (r && r.doc !== ctx.doc) ctx.edit(r.doc, r.path);
  };
  const none = path ? undefined : "Add a slideshow first";
  return {
    label: "Position",
    commands: [
      {
        id: "slide-place-page",
        label: "Top of page",
        icon: "page",
        small: true,
        pressed: at === "page",
        keywords: "slideshow position this page content",
        disabled: none ?? (ctx.page ? undefined : "Add a page first"),
        run: place("page"),
      },
      {
        id: "slide-place-header",
        label: "In the header",
        icon: "header",
        small: true,
        pressed: at === "header",
        keywords: "slideshow position every page header",
        disabled: none ?? (regionPart(ctx, "header") ? undefined : "This design has no header"),
        run: place("header"),
      },
    ],
  };
}

function findInHeader(ctx: TabContext, type: string): string {
  const h = regionPart(ctx, "header");
  return h ? findFirst(ctx.doc, `part:${h.id}`, type) : "";
}

const regionEntries = [
  ["body", "Body", "Edit body", "page"],
  ["header", "Header", "Edit header", "header"],
  ["footer", "Footer", "Edit footer", "footer"],
  ["slideshow", "Slideshow", "Edit slideshow", "slides"],
  ["sidebar", "Sidebar", "Edit sidebar", "sidebar"],
] as const satisfies readonly (readonly [string, string, string, IconName])[];

type RegionTab = (typeof regionEntries)[number][0];

function selectedRegion(ctx: TabContext): RegionTab | undefined {
  const path = parsePath(ctx.selected);
  if (!path) return undefined;
  for (let node = ctx.selected; node.includes("/"); node = parentOf(node)) {
    if (getNode(ctx.doc, node)?.type === "slideshow") return "slideshow";
  }
  if (path.scope === "part") {
    const area = ctx.doc.parts?.find((part) => part.id === path.id)?.area;
    if ((area === "header" || area === "footer" || area === "sidebar") && regionPart(ctx, area)?.id === path.id) return area;
  }
  if (path.scope === "page" || path.scope === "template") return "body";
}

function openComponentsTab(ctx: TabContext, region: "slideshow" | "sidebar"): Command {
  return {
    id: `open-${region}-insert`, label: "Open Components tools", icon: "group",
    keywords: `insert add ${region} container layout`, navigatesRibbon: true,
    run: () => ctx.activateTab?.("insert"),
  };
}

function outerRegionsGroup(ctx: TabContext): Group {
  const commands: Command[] = [];
  for (const area of ["before-header", "after-footer"] satisfies OuterRegion[]) {
    const top = area === "before-header";
    const part = ctx.doc.parts?.find((item) => item.area === area);
    const shown = part && ctx.doc.templates?.some((template) =>
      template.nodes?.some((node) => node.type === "part" && node.props?.ref === part.id));
    const selectedTemplate = activeTemplate(ctx);
    const here = shown && part.nodes?.length && selectedTemplate?.nodes?.some(
      (node) => node.type === "part" && node.props?.ref === part.id,
    );
    const icon = top ? "header" : "footer";
    const keywords = top ? "announcement top contact social preheader strip" : "copyright legal bottom postfooter strip";
    commands.push({
      id: `region-${area}`, icon, keywords, navigatesRibbon: true,
      label: here ? (top ? "Edit top strip" : "Edit bottom strip") :
        (top ? "Add top strip" : "Add bottom strip"),
      disabled: ctx.doc.templates?.length ? undefined : "Add a page first",
      run: () => {
        if (here) ctx.select(`part:${part.id}/0`);
        else {
          const result = showOuterRegion(ctx.doc, area, true);
          ctx.edit(result.doc, result.path);
        }
        ctx.activateTab?.("content");
      },
    });
    if (shown) commands.push({
      id: `region-hide-${area}`, icon: "part",
      label: top ? "Hide top strip" : "Hide bottom strip",
      keywords,
      run: () => ctx.edit(showOuterRegion(ctx.doc, area, false).doc, ""),
    });
  }
  return { label: "Optional site strips", commands };
}

function regionsTab(ctx: TabContext, active?: RegionTab): Tab {
  return {
    id: "regions",
    label: "Regions",
    groups: [{
      label: "Edit a site region",
      commands: regionEntries.map(([region, title, label, icon]) => ({
        id: `region-open-${region}`, label, icon, navigatesRibbon: true,
        keywords: `${title} site region section controls`,
        run: () => {
          const path = region === "slideshow" ? slideshowPath(ctx) : region === "body" ? "" : regionBox(ctx, region);
          if (active !== region) ctx.select(path);
          ctx.activateTab?.(region);
        },
      })),
    }, outerRegionsGroup(ctx)],
  };
}

// Build task tabs followed by selection and region tools. All commands
// remain indexed by the finder, even while their tab is contextual.
export function studioTabs(ctx: TabContext): Tab[] {
  const tabs = openTabs(ctx);
  return ctx.tools ? lockTools(tabs, ctx.tools) : tabs;
}

function openTabs(ctx: TabContext): Tab[] {
  const tabs = baseTabs(ctx);
  const header = regionPart(ctx, "header");
  const menu = header ? findFirst(ctx.doc, `part:${header.id}`, "menu") : "";
  const styles: Record<string, Group[]> = {
    header: regionStyle(ctx, "header", regionBox(ctx, "header"), "This design has no header"),
    menu: regionStyle(ctx, "menu", menu, "Add a menu to the header first"),
    slideshow: regionStyle(ctx, "slideshow", slideshowPath(ctx), "Add a slideshow first"),
    sidebar: regionStyle(ctx, "sidebar", regionBox(ctx, "sidebar"), "Add a sidebar first"),
    footer: regionStyle(ctx, "footer", regionBox(ctx, "footer"), "This design has no footer"),
  };
  // As in the atlas: Background, Layout and Effects come right after the
  // tab's first group, before the region's own content groups.
  for (const t of tabs) if (styles[t.id]) t.groups.splice(1, 0, ...styles[t.id]);
  const container = containerPath(ctx);
  // Style the nearest real layout box, not the outer site container.
  let box = ctx.selected;
  while (box.includes("/") && !["group", "columns", "column"].includes(getNode(ctx.doc, box)?.type ?? ""))
    box = parentOf(box);
  const row = rowOf(ctx.doc, ctx.selected);
  const columnCount = row && row !== ctx.selected ? getNode(ctx.doc, row)?.children?.length ?? 0 : 0;
  const adjacentColumns: Command[] = ctx.addColumnAt && columnCount
    ? (["before", "after"] as const).map(side => ({
      id: `column-add-${side}`, label: side === "before" ? "Add column before" : "Add column after",
      icon: "new", small: true,
      disabled: columnCount >= maxColumns ? "Limit: 12 columns" : undefined,
      run: () => ctx.addColumnAt?.(ctx.selected, side),
    }))
    : [];
  const adjacentRows: Command[] = row.startsWith("page:") && ctx.addRowAt
    ? (["above", "below"] as const).map(side => ({
      id: `row-add-${side}`, label: side === "above" ? "Add row above" : "Add row below",
      icon: "new", small: true, run: () => ctx.addRowAt?.(ctx.selected, side),
    }))
    : [];
  const containerTab: Tab = {
    id: "container", label: "Container", groups: [
      { label: "Layout boxes", commands: [containerCmd(ctx)] },
      { label: "Selection", commands: [
        rowsCmd(ctx),
        ...adjacentColumns,
        ...adjacentRows,
        ...(row.startsWith("page:") && ctx.openColumnDistribution && (getNode(ctx.doc, row)?.children?.length ?? 0) > 1 ?
          (["distribute", "copy"] as const).map(mode => ({
            id: mode === "copy" ? "copy-column-width" : "distribute-column-widths",
            label: mode === "copy" ? "Copy column width" : "Distribute column widths",
            icon: "columns" as const, small: true, run: () => ctx.openColumnDistribution?.(row, mode),
          })) : []),
        {
          id: "select-container",
          label: "Select page container",
          icon: "group",
          keywords: "content area box",
          disabled: container ? undefined : "The page's template has no content slot",
          run: () => ctx.select(container),
        },
      ] },
      ...regionStyle(ctx, "container", box.includes("/") ? box : container, "The page's template has no content slot"),
    ],
  };
  const areaGroups: Group[] = [
    {
      label: "Widget areas",
      commands: [
        areaCmd(ctx),
        (() => {
          const first = (["header", "footer", "sidebar"] as const)
            .map((a) => regionPart(ctx, a))
            .map((p) => (p ? findFirst(ctx.doc, `part:${p.id}`, "area") : ""))
            .find(Boolean);
          return {
            id: "select-area",
            label: "Select area",
            icon: "part",
            keywords: "widget area region position",
            disabled: first ? undefined : "No widget area yet",
            run: () => ctx.select(first!),
          } as Command;
        })(),
      ],
    },
    { label: "Place widget area", commands: [areaIn(ctx, "header"), areaIn(ctx, "sidebar"), areaIn(ctx, "footer")] },
  ];

  const get = (id: string) => tabs.find((tab) => tab.id === id)!;
  const content = get("content");
  const regionGroups: Group[] = [];
  const regionPresets: Command[] = [];
  const selected = selectedRegion(ctx);
  for (const [id, title] of [...regionEntries, ["menu", "Menu"]] as const) {
    const source = get(id);
    if (id !== "menu") {
      source.contextual = true;
      source.contextRelevant = selected === id;
    }
    if (id === "header" || id === "footer") {
      for (const group of source.groups) {
        const preset = group.commands.find(command => command.id === `${id}-presets`);
        if (!preset) continue;
        group.commands = group.commands.filter(command => command !== preset);
        regionPresets.push({ ...preset, label: id === "header" ? "Header layouts…" : "Footer layouts…", opensDialog: true });
      }
      source.groups = source.groups.filter(group => group.commands.length > 0);
    }
    const addIndex = source.groups.findIndex((group) => group.label === "Add");
    if (addIndex >= 0) {
      const [add] = source.groups.splice(addIndex, 1);
      regionGroups.push({
        ...add, label: `${title} elements`,
        hidden: id === "menu" ? getNode(ctx.doc, ctx.selected)?.type !== "menu" : selected !== id,
      });
    }
  }
  // Keep everyday insertion independent of page management and post design.
  const pageTab: Tab = { id: "pages", label: "Pages", groups: content.groups };
  const elements = elementGroups(ctx);
  const defaults = elements.find((group) => group.label === "Styles")!;
  const general = get("general");
  const elementDefaults = general.groups.find((group) => group.label === "Element defaults")!;
  elementDefaults.commands.push(...defaults.commands.filter((command) => command.id === "content-defaults"));
  const postTab: Tab = { id: "posts", label: "Posts", groups: [
    ...postGroups(ctx),
    { label: "Styles", commands: defaults.commands.filter((command) => command.id === "post-defaults") },
  ] };
  content.label = "Elements";
  content.groups = [...elements.filter((g) => g.label !== "Styles"), ...regionGroups];
  const premade: Tab = { id: "insert", label: "Components", groups: [
    { label: "Table", commands: [insertCmd(ctx, "table", "table"), {
      id: "paste-spreadsheet", label: "Paste cells from a spreadsheet", short: "Paste cells", icon: "table", opensDialog: true,
      keywords: "excel sheets numbers clipboard tsv spreadsheet paste coller tableur cellules",
      disabled: ctx.openPaste ? undefined : "Add a page first",
      run: () => ctx.openPaste?.("cells"),
    }] },
    { label: "Objects", commands: [
      { ...insertCmd(ctx, "details", "disclosure"), keywords: "details disclosure faq accordion expand toggle summary collapse" },
      { ...insertCmd(ctx, "tabs", "tabs"), keywords: "tabs tabbed panel switch onglets" },
      { ...insertCmd(ctx, "contact-form", "form"), small: true, keywords: "contact email enquiry inquiry form message" },
      { ...s6b("R21", insertCmd(ctx, "embed", "video")), small: true }, { ...s6b("R21", insertCmd(ctx, "map", "pin")), small: true },
    ] },
    { label: "Shapes", commands: [{
      id: "shape-gallery", label: "Shapes…", icon: "star", opensDialog: true,
      keywords: "vector wave flag circle diamond shape",
      disabled: ctx.openShapes ? undefined : "Add a page first",
      run: () => ctx.openShapes?.(),
    }] },
    { label: "Ready-made sections", commands: [
      ...(ctx.openSectionLibrary ? [{
        id: "section-library", label: "Section library…", icon: "template" as const,
        opensDialog: true, keywords: "ready-made sections faq team gallery patterns", run: ctx.openSectionLibrary,
      }] : []),
      ...(ctx.openSectionArrangement ? [{
        id: "section-arrangement", label: "Change arrangement…", icon: "columns" as const,
        opensDialog: true, keywords: "section replace layout arrangement preserve", run: ctx.openSectionArrangement,
      }] : []),
      addHeroCmd(ctx),
      {
        id: "add-image-with-text", label: "Image with text", icon: "image", action: "add",
        keywords: "split composition editorial picture paragraph overlap wrap section",
        disabled: !ctx.page || ctx.postView ? "Open a page to add an image with text" : undefined,
        run: () => {
          if (!ctx.page || ctx.postView) return;
          const added = insertImageText(ctx.doc, ctx.page, ctx.selected);
          if (added) ctx.edit(added.doc, added.path);
        },
      },
      ...(ctx.openHeroPatterns && ctx.designs !== "hidden" ? [{
        id: "hero-patterns", label: "Hero patterns…", icon: "template" as const, paid: ctx.designs === "locked",
        keywords: "hero patterns section banner layout video overlay",
        opensDialog: true, run: ctx.designs === "locked" && ctx.tools ? () => ctx.tools?.show("heroes") : ctx.openHeroPatterns,
      }] : []),
      insertCmd(ctx, "slideshow", "slides"),
    ] },
    { label: "Site parts", commands: [
      ...regionPresets,
      ...[regionContainerCmd(ctx, "header"), regionContainerCmd(ctx, "footer"),
        { ...placeCmd(ctx, "footer-columns", "Footer columns", "columns", "footer", "columns", ["paragraph"], "layout"), short: "Footer columns" },
        ...(!regionPart(ctx, "sidebar") ? sidebarCmds(ctx).main : []),
      ].map((command): Command => ({ ...command, small: true })),
      { id: "parts-browser", label: "Reusable parts…", icon: "part", opensDialog: true, small: true,
        keywords: "parts template reusable header footer cms structure", run: () => ctx.showPanel("structure") },
      { id: "library", label: "Library…", icon: "library", opensDialog: true, small: true,
        keywords: "saved sections bookmark reuse", run: ctx.openLibrary },
    ] },
    ...areaGroups,
    { label: "Row of areas", commands: [areaRowCmd(ctx, 2), areaRowCmd(ctx, 3), areaRowCmd(ctx, 4)] },
  ] };
  return [general, containerTab, content, premade, pageTab, postTab, get("menu"), regionsTab(ctx, selected),
    ...(ctx.viewGroups ? [{ id: "view", label: "View", groups: ctx.viewGroups }] : []),
    ...["format", "table-design", "table"].map(get),
    ...regionEntries.filter(([id]) => id !== "body").map(([id]) => get(id)),
    get("editor"), get("body")];
}
