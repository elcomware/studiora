import { describe, expect, it } from "vitest";
import { addFloatingRail, findFloatingRail, floatingRailBlocker } from "./floatingRail";
import type { Doc } from "./doc";

const draft = {
  tokens: { base: { background: "paper", text: "ink" } },
  pages: [{ id: "home", status: "publish", title: "Home" }],
  parts: [{ id: "shared", area: "footer", nodes: [] }, { id: "other", area: "footer", nodes: [] }],
  menus: [{ id: "quick", name: "Quick links", items: [{ page: "home", label: "Home" }] }],
} as unknown as Doc;

describe("floating utility rails", () => {
  it("inserts one editable aside in the chosen footer using the actual selected menu", () => {
    const placed = addFloatingRail(draft, "other", "quick")!;
    expect(placed.path).toBe("part:other/0");
    expect(draft.parts?.[1].nodes).toEqual([]);
    expect(placed.doc.parts?.[0].nodes).toEqual([]);
    expect(placed.doc.parts?.[1].nodes?.[0]).toMatchObject({
      type: "group",
      props: { tag: "aside", position: "fixed", offsetBottom: "4.25rem", hidden: "true", "hidden@desktop": "false", background: "paper" },
      children: [{ type: "menu", props: { menu: "quick", orientation: "vertical", overlay: "never" } }],
    });
    expect(placed.doc.menus).toEqual(draft.menus);
    expect(findFloatingRail(placed.doc, "other")).toBe(placed.path);
    expect(addFloatingRail(placed.doc, "other", "quick")).toBeNull();
  });

  it("rejects missing, nested, unlinked or excessive menus without editing the document", () => {
    expect(floatingRailBlocker(draft, "header", "quick")).toBe("footer");
    expect(floatingRailBlocker(draft, "shared", "not-found")).toBe("menu");
    for (const items of [[], [{ label: "Submenu", page: "home", items: [{ label: "Child", page: "home" }] }], [{ label: "Draft", page: "draft" }], Array.from({ length: 7 }, () => ({ label: "Link", url: "https://example.com" }))]) {
      const d = { ...draft, menus: [{ id: "quick", name: "Quick links", items }] };
      expect(floatingRailBlocker(d, "shared", "quick")).toBe("menu");
      expect(addFloatingRail(d, "shared", "quick")).toBeNull();
    }
  });
});
