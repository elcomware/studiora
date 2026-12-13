import {
  duplicate,
  findFirst,
  getNode,
  insertNear,
  move,
  parentOf,
  parsePath,
  remove,
  spec,
  updatePart,
  type Doc,
  type Page,
} from "./doc";
import type { Command, Tab } from "./Ribbon";
import type { IconName } from "./icons";
import type { Panel } from "./panels";
import { ready } from "./ready";
import { richCommand, richTypes, type RichCommand } from "./richtext";

export type { Panel };

// The ribbon's tabs and commands (docs/STUDIO-RIBBON.md). Working commands
// run now; the rest say which plan item brings them. When a plan item
// lands, its "soon" entries here become working commands.

export type TabContext = {
  doc: Doc;
  page: Page | undefined;
  selected: string;
  select: (path: string) => void;
  showPanel: (p: Panel) => void;
  edit: (next: Doc, select?: string) => void;
  addPage: () => void;
  deletePage: () => void;
  insertElement: (type: string) => void;
};

const soon = (id: string, label: string, icon: IconName, item: string, keywords?: string): Command => ({
  id,
  label,
  icon,
  unavailable: item,
  keywords,
});

const partOf = (doc: Doc, area: "header" | "footer") => doc.parts?.find((p) => p.area === area);

// selectIn selects the first node of a type in a site region, or is
// disabled with the reason when there is none.
function selectIn(ctx: TabContext, id: string, label: string, icon: IconName, area: "header" | "footer", type?: string): Command {
  const part = partOf(ctx.doc, area);
  const path = !part ? "" : type ? findFirst(ctx.doc, `part:${part.id}`, type) : part.nodes?.length ? `part:${part.id}/0` : "";
  return {
    id,
    label,
    icon,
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
  const part = partOf(ctx.doc, area);
  const scope = part ? `part:${part.id}` : "";
  const found = part ? findFirst(ctx.doc, scope, type) : "";
  return {
    id,
    label,
    icon,
    keywords,
    pressed: !!found && ctx.selected === found,
    disabled: part ? undefined : `This design has no ${area}`,
    run: () => {
      if (found) return ctx.select(found);
      const make = spec(type)?.make;
      if (!part || !make) return;
      const anchor = anchors.map((a) => findFirst(ctx.doc, scope, a)).find(Boolean) ?? "";
      const first = part.nodes?.[0];
      const fallback = first && spec(first.type)?.container ? `${scope}/0` : scope;
      const r = insertNear(ctx.doc, anchor, fallback, make(ctx.doc));
      if (r) ctx.edit(r.doc, r.path);
    },
  };
}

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
    keywords,
    pressed: undefined,
    run: () => {
      base.run?.();
      requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`f-${field}`)?.focus()));
    },
  };
}

// stickyCmd keeps the header at the top of the window while the page
// scrolls (Part.sticky).
function stickyCmd(ctx: TabContext): Command {
  const part = partOf(ctx.doc, "header");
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

const insertCmd = (ctx: TabContext, type: string, icon: IconName): Command => ({
  id: `insert-${type}`,
  label: spec(type)?.label ?? type,
  icon,
  run: () => ctx.insertElement(type),
  disabled: ctx.page || ctx.selected ? undefined : "Add a page first",
  keywords: "insert add element",
});

// focusStyle opens the selection's style section holding prop and puts the
// cursor in that field (whichever device the editor shows).
export function focusStyle(prop: string) {
  const editor = document.querySelector<HTMLElement>(".inspector .style-editor");
  const field = editor?.querySelector<HTMLElement>(`[id="st-${prop}"], [id^="st-${prop}@"]`);
  const details = field?.closest("details");
  if (details && !details.open) details.open = true;
  // Opening fires toggle, which re-renders; focus once that settles.
  requestAnimationFrame(() => {
    const again = editor?.querySelector<HTMLElement>(`[id="st-${prop}"], [id^="st-${prop}@"]`);
    again?.focus();
    again?.scrollIntoView({ block: "nearest" });
  });
}

// boxCmd opens the selection's style editor at a property; until both
// targets compile box styles (ready.boxStyles) it says which plan item
// brings it.
const boxCmd = (id: string, label: string, icon: IconName, prop: string, disabled?: string): Command =>
  ready.boxStyles
    ? { id, label, icon, run: () => focusStyle(prop), disabled, keywords: "style box" }
    : soon(id, label, icon, "R3 · box styles (waiting for the targets)");

// richCmd applies an inline format to the selected words of the open
// text field; with a site panel open it shows the element's field first.
const richCmd = (ctx: TabContext, id: string, label: string, icon: IconName, cmd: RichCommand): Command => ({
  id,
  label,
  icon,
  keywords: "format inline rich text",
  run: () => {
    if (richCommand(cmd)) return;
    ctx.select(ctx.selected);
    requestAnimationFrame(() => requestAnimationFrame(() => richCommand(cmd)));
  },
});

export function studioTabs(ctx: TabContext): Tab[] {
  const { doc, page, selected } = ctx;
  const node = selected ? getNode(doc, selected) : undefined;
  const p = selected ? parsePath(selected) : null;
  const index = p ? p.indexes[p.indexes.length - 1] : 0;
  const parent = p && p.indexes.length > 1 ? parentOf(selected) : "";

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
              icon: "font",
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
              run: () => ctx.showPanel("page-background"),
              keywords: "page background picture",
            },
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
          commands: [soon("to-top", "Scroll to top", "toTop", "R2 · scroll-to-top button")],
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
        {
          label: "Behaviour",
          commands: [stickyCmd(ctx), soon("header-presets", "Presets", "template", "R4 · header presets")],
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
            selectIn(ctx, "select-menu", "Select menu", "menu", "header", "menu"),
            {
              id: "menu-editor",
              label: "Menu items",
              icon: "submenu",
              run: () => ctx.showPanel("menu"),
              keywords: "links nest reorder submenu navigation",
            },
          ],
        },
        {
          label: "Layout",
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
      ],
    },
    {
      id: "slideshow",
      label: "Slideshow",
      groups: [
        {
          label: "Slides",
          commands: [soon("slides", "Add slideshow", "slides", "R11 · slideshow")],
        },
        {
          label: "Playback",
          commands: [
            soon("slide-transition", "Transition", "transition", "R11 · slideshow"),
            soon("slide-timing", "Timing", "timer", "R11 · slideshow"),
            soon("slide-nav", "Arrows and dots", "slides", "R11 · slideshow"),
          ],
        },
      ],
    },
    {
      id: "content",
      label: "Content",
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
              id: "page-settings",
              label: "Page settings",
              icon: "settings",
              run: () => ctx.select(""),
              disabled: page ? undefined : "No page is open",
              pressed: !!page && !selected,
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
          label: "Page layout",
          commands: [
            soon("page-title", "Page title", "title", "R6 · page title"),
            {
              id: "page-template",
              label: "Template",
              icon: "template",
              run: () => {
                ctx.select("");
                setTimeout(() => document.getElementById("pg-template")?.focus(), 0);
              },
              disabled: page ? undefined : "No page is open",
              keywords: "layout page template",
            },
          ],
        },
        {
          label: "Columns",
          commands: [
            insertCmd(ctx, "columns", "columns"),
            insertCmd(ctx, "group", "group"),
            soon("rows", "Rows and cells", "rows", "R6 · rows and cells"),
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
          commands: [soon("sidebar", "Add sidebar", "sidebar", "R10 · sidebar")],
        },
        {
          label: "Placement",
          commands: [
            soon("sidebar-left", "Left", "sidebarLeft", "R10 · sidebar position"),
            soon("sidebar-right", "Right", "sidebar", "R10 · sidebar position"),
            soon("sidebar-width", "Width", "width", "R10 · sidebar width"),
          ],
        },
        {
          label: "Areas",
          commands: [soon("widget-area", "Widget area", "part", "R12 · widget areas")],
        },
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
            placeCmd(ctx, "footer-columns", "Footer columns", "columns", "footer", "columns", ["paragraph"], "layout"),
          ],
        },
        {
          label: "Presets",
          commands: [soon("footer-presets", "Presets", "template", "R7 · footer presets")],
        },
      ],
    },
    {
      id: "elements",
      label: "Elements",
      groups: [
        {
          label: "Text",
          commands: [
            insertCmd(ctx, "heading", "heading"),
            insertCmd(ctx, "paragraph", "paragraph"),
            insertCmd(ctx, "button", "button"),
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
          label: "Layout",
          commands: [insertCmd(ctx, "spacer", "spacer"), insertCmd(ctx, "group", "group"), insertCmd(ctx, "columns", "columns")],
        },
        {
          label: "More",
          commands: [
            insertCmd(ctx, "list", "list"),
            insertCmd(ctx, "quote", "quote"),
            insertCmd(ctx, "separator", "separator"),
            insertCmd(ctx, "icon", "star"),
            insertCmd(ctx, "table", "table"),
          ],
        },
      ],
    },
  ];

  if (node && p) {
    tabs.push({
      id: "format",
      label: "Format",
      contextual: true,
      groups: [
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
              run: () => ctx.edit(...flip(move(doc, selected, 1))),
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
          label: "Box",
          commands: [
            boxCmd("box-bg", "Background", "background", "background"),
            boxCmd("box-padding", "Padding", "padding", "padding"),
            boxCmd("box-margin", "Margin", "margin", "margin"),
            boxCmd("box-border", "Border", "border", "borderWidth"),
            boxCmd("box-radius", "Corners", "radius", "borderRadius"),
            boxCmd("box-shadow", "Shadow", "shadow", "shadow"),
            boxCmd("box-height", "Min height", "height", "minHeight"),
          ],
        },
        {
          label: "Per device",
          commands: [
            ready.boxStyles
              ? {
                  id: "box-devices",
                  label: "Tablet and desktop",
                  icon: "tablet",
                  keywords: "responsive breakpoint hide show",
                  run: () =>
                    document
                      .querySelector<HTMLButtonElement>('.inspector .style-editor [role="group"] button[title^="Tablet"]')
                      ?.click(),
                }
              : soon("box-devices", "Tablet and desktop", "tablet", "R3 · box styles (waiting for the targets)"),
            boxCmd("box-hidden", "Show or hide", "hidden", "hidden"),
          ],
        },
      ],
    });
    if (richTypes.has(node.type)) {
      tabs.push({
        id: "editor",
        label: "Editor",
        contextual: true,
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
        ],
      });
    }
  }
  return tabs;
}

const flip = (r: { doc: Doc; path: string }): [Doc, string] => [r.doc, r.path];
