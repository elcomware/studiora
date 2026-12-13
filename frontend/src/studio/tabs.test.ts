import simpleJSON from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { findFirst, type Doc } from "./doc";
import { studioTabs, type TabContext } from "./tabs";

const simple = (): Doc => JSON.parse(simpleJSON);

const context = (doc: Doc, selected = ""): TabContext => ({
  doc,
  page: doc.pages?.[0],
  selected,
  select: () => {},
  showPanel: () => {},
  edit: () => {},
  addPage: () => {},
  deletePage: () => {},
  insertElement: () => {},
});

describe("ribbon", () => {
  it("has no unbuilt command on any tab, whatever is selected", () => {
    const d = simple();
    for (const selected of ["", findFirst(d, "page:home", "heading"), "part:header/0", "template:page/0"]) {
      const tabs = studioTabs(context(d, selected));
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
            expect(c.unavailable, `${tab.label} › ${c.label}`).toBeUndefined();
            expect(c.run, `${tab.label} › ${c.label} does something`).toBeTypeOf("function");
          }
    }
  });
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
