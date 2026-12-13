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
        expect.arrayContaining(["General", "Body", "Header", "Menu", "Slideshow", "Content", "Sidebar", "Footer", "Elements"]),
      );
      for (const tab of tabs)
        for (const g of tab.groups)
          for (const c of g.commands) {
            expect(c.unavailable, `${tab.label} › ${c.label}`).toBeUndefined();
            expect(c.run, `${tab.label} › ${c.label} does something`).toBeTypeOf("function");
          }
    }
  });
});
