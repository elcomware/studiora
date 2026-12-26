import simpleJSON from "../../../starters/designs/simple.json?raw";
import { describe, expect, it, vi } from "vitest";
import { findFirst, setProp, type Doc } from "./doc";
import { commandTool, elementTool, lockTools, styleTool, type PaidTool } from "./paidTools";
import { styleProps } from "./styles";
import { studioTabs, type TabContext } from "./tabs";

const nothing = () => {};
const ribbon = (state: "open" | "locked" | "hidden", show: (tool: PaidTool) => void = nothing, doc: Doc = JSON.parse(simpleJSON)) => studioTabs({
  doc, page: doc.pages![0], selected: findFirst(doc, "page:home", "heading"), select: nothing, showPanel: nothing, edit: nothing, addPage: nothing,
  deletePage: nothing, duplicatePage: nothing, insertElement: nothing, openContainers: nothing, clipboard: null, copy: nothing, paste: nothing,
  saveToLibrary: nothing, openLibrary: nothing, postView: "", setPostView: nothing, openSectionArrangement: nothing, openDividerGallery: nothing,
  openSectionLibrary: nothing,
  tools: { state, show },
} as TabContext);
const all = (tabs: ReturnType<typeof ribbon>) => tabs.flatMap((tab) => tab.groups.flatMap((group) => group.commands));
const free = ["insert-table", "insert-details", "insert-contact-form", "insert-video", "insert-separator", "wave-divider",
  "section-library", "container-add", "insert-list", "insert-button", "insert-image", "insert-quote", "insert-choice", "insert-icon",
  "header-add-container", "footer-add-container", "menu-presets", "widget-area", "library", "sticky", "body-image", "body-bg", "box-shadow", "box-hidden", "menu-submenu"];

describe("the advanced tools of the paid plans", () => {
  it("lock on every ribbon tab, and tell what they are", () => {
    const show = vi.fn();
    const locked = all(ribbon("locked", show)).filter((command) => command.paid);
    expect(new Set(locked.map((command) => commandTool(command.id)))).toEqual(new Set(["site-css", "site-js", "mega-menu", "moving-backgrounds",
      "motion", "forms", "tabs", "slideshow", "embeds", "shapes", "spreadsheet", "arrangement", "area-rows", "gradients",
      "hero-section", "image-text", "region-layouts", "footer-columns", "description-list", "download-list", "paste-list"]));
    for (const command of locked) { expect(command.disabled).toBeUndefined(); command.run!(); }
    expect(show.mock.calls.map(([tool]) => tool)).toEqual(locked.map((command) => commandTool(command.id)));
  });

  it("leave the free tools alone", () => {
    const commands = all(ribbon("locked"));
    for (const id of free) {
      expect(commands.some((command) => command.id === id), id).toBe(true);
      expect(commandTool(id), id).toBeUndefined();
    }
    for (const type of ["contact-form", "details", "table", "video", "image", "list", "choice"]) expect(elementTool(type), type).toBeUndefined();
  });

  it("disappear when someone does not want to see them, without empty groups", () => {
    const tabs = ribbon("hidden");
    expect(all(tabs).filter((command) => commandTool(command.id))).toEqual([]);
    expect(tabs.flatMap((tab) => tab.groups).filter((group) => ["Advanced code", "Shapes", "Row of areas"].includes(group.label))).toEqual([]);
  });

  it("can still be switched off where a project uses them", () => {
    const doc: Doc = JSON.parse(simpleJSON), header = doc.parts!.find((part) => part.area === "header")!;
    const used = setProp(doc, findFirst(doc, `part:${header.id}`, "menu"), "submenu", "mega");
    expect(all(ribbon("locked", nothing, used)).find((command) => command.id === "menu-mega")?.paid).toBeUndefined();
  });

  it("leave what a footer already holds within reach", () => {
    const doc: Doc = JSON.parse(simpleJSON), footer = doc.parts!.find((part) => part.area === "footer")!;
    const columns = (nodes: Doc["parts"]) => all(ribbon("locked", nothing, { ...doc, parts: nodes })).find((command) => command.id === "footer-columns");
    const others = doc.parts!.filter((part) => part !== footer);
    expect(columns([...others, { ...footer, nodes: [{ type: "group", children: [] }] }])?.paid).toBe(true);
    const there = columns([...others, { ...footer, nodes: [{ type: "columns", children: [{ type: "column", children: [] }] }] }]);
    expect(there?.paid).toBeUndefined();
    expect(there?.action).toBe("select");
  });

  it("open with the add-on", () => {
    const tabs = ribbon("open");
    expect(all(tabs).some((command) => command.paid)).toBe(false);
    expect(lockTools(tabs, { state: "open", show: nothing })).toBe(tabs);
  });

  it("name the style settings they hold", () => {
    expect(styleProps.map(({ key }) => key).filter(styleTool)).toEqual(["position", "offsetTop", "offsetRight", "offsetBottom", "offsetLeft", "zIndex", "appears",
      "gradientType", "gradientFrom", "gradientFromStop", "gradientVia", "gradientViaStop", "gradientTo", "gradientToStop", "gradientAngle",
      "texture", "textureOpacity", "textureTone", "backgroundAttachment", "backgroundVideo", "rotate", "animation", "animationDelay"]);
  });
});
