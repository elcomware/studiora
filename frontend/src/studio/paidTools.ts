import { createContext, useContext } from "react";
import type { Command, Tab } from "./Ribbon";

// The advanced tools of the paid plans. The app is complete without them: they
// are faster or finer ways, or finished elements. A project that holds one
// always opens, shows and exports it (docs/contracts).

/** What opens them: the add-on's permission, and the product that plans name. */
export const toolsPermission = "tools";

export type PaidTool = "site-css" | "site-js" | "element-code" | "mega-menu" | "moving-backgrounds" | "motion" | "filters" |
  "forms" | "tabs" | "slideshow" | "embeds" | "shapes" | "spreadsheet" | "arrangement" | "area-rows" | "gradients" | "position" | "scrollbar" |
  // These save time: free tools make the same by hand.
  "hero-section" | "image-text" | "region-layouts" | "footer-columns" | "description-list" | "download-list" | "paste-list";

const designs = ["heroes", "sections", "kits"] as const;
/** The finished designs, an add-on of their own. */
export type PaidDesign = typeof designs[number];
/** What the Translate add-on opens: more languages, and joining page copies. */
export type PaidLanguages = "languages";
export type PaidThing = PaidTool | PaidDesign | PaidLanguages;
export const isDesign = (thing: PaidThing): thing is PaidDesign => (designs as readonly string[]).includes(thing);

/** The product the shop sells it as, in plans or on its own. */
export const languagesProduct = "translator";

/** Open to use, locked, or not to be seen. A click on something locked shows a
 * small note beside it, with the way to the plans. */
export type ToolLock = { state: "open" | "locked" | "hidden"; show: (thing: PaidThing) => void };
export const PaidTools = createContext<ToolLock>({ state: "open", show: () => {} });
export const usePaidTools = () => useContext(PaidTools);

const commands = new Map<string, PaidTool>(Object.entries({
  "custom-css": "site-css", "custom-js": "site-js", "menu-mega": "mega-menu", rotate: "motion", entrance: "motion",
  "insert-form": "forms", "insert-tabs": "tabs", "insert-slideshow": "slideshow", "insert-embed": "embeds", "insert-map": "embeds",
  "shape-gallery": "shapes", "divider-gallery": "shapes", "paste-spreadsheet": "spreadsheet", "section-arrangement": "arrangement",
  "add-hero": "hero-section", "add-image-with-text": "image-text", "header-presets": "region-layouts", "footer-presets": "region-layouts",
  "menu-position": "region-layouts", "footer-columns": "footer-columns", "insert-description-list": "description-list",
  "insert-download-list": "download-list", "paste-list": "paste-list",
}));
const elements = new Map<string, PaidTool>(Object.entries({
  form: "forms", "form-field": "forms", tabs: "tabs", tab: "tabs", slideshow: "slideshow", slide: "slideshow", embed: "embeds", map: "embeds",
  "description-list": "description-list", "download-list": "download-list",
}));

/** The paid tool behind a ribbon command. */
export const commandTool = (id: string): PaidTool | undefined => commands.get(id) ?? (
  id.startsWith("area-row-") ? "area-rows" : /^(body|\w+-box)-(video|fixed)$/.test(id) ? "moving-backgrounds" :
  /^(body|\w+-box)-(gradient|texture)$/.test(id) ? "gradients" : undefined);

/** The paid tool that adds an element of this type. */
export const elementTool = (type: string): PaidTool | undefined => elements.get(type);

/** The paid tool behind a style setting. The overlay colour, which keeps words readable, is free. */
export const styleTool = (key: string): PaidTool | undefined =>
  /^(gradient|texture)/.test(key) ? "gradients" : /^background(Attachment|Video)$/.test(key) ? "moving-backgrounds" :
  /^(position$|offset|zIndex$|appears$)/.test(key) ? "position" : /^(rotate$|animation)/.test(key) ? "motion" : undefined;

/** The ribbon with its paid tools closed: a click tells which plans hold them. What is already on, such as a Mega menu, can go off, and what is already there can be selected. */
export function lockTools(tabs: Tab[], { state, show }: ToolLock): Tab[] {
  if (state === "open") return tabs;
  const closed = (command: Command): Command[] => {
    const tool = commandTool(command.id);
    if (!tool || command.pressed || command.action === "select") return [command];
    return state === "hidden" ? [] : [{ ...command, paid: true, opensDialog: true, pressed: undefined, disabled: undefined, run: () => show(tool) }];
  };
  return tabs.map((tab) => ({ ...tab, groups: tab.groups.flatMap((group) => {
    const commands = group.commands.flatMap(closed);
    return commands.length || !group.commands.length ? [{ ...group, commands }] : [];
  }) }));
}
