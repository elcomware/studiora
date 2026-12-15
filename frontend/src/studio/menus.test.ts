import simpleJSON from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import type { Doc } from "./doc";
import {
  addItem,
  addMenu,
  canIndent,
  canPlaceUnder,
  indentItem,
  itemAt,
  menuUses,
  moveItem,
  outdentItem,
  placeUnder,
  removeItem,
  removeMenu,
  updateItem,
} from "./menus";

const simple = (): Doc => JSON.parse(simpleJSON);
const labels = (d: Doc) => JSON.stringify(d.menus![0].items, ["label", "items"]);
const main = (d: Doc) => d.menus!.find((m) => m.id === "main")!;

describe("menu editing", () => {
  it("adds, updates and removes items without touching the original", () => {
    const d = simple();
    const added = addItem(d, "main", [], { label: "Blog", url: "https://example.com" });
    expect(main(added).items).toHaveLength(4);
    expect(main(d).items).toHaveLength(3);
    const toPage = updateItem(added, "main", [3], { page: "about" });
    expect(itemAt(main(toPage), [3])).toEqual({ label: "Blog", page: "about" });
    const toURL = updateItem(toPage, "main", [3], { url: "#news" });
    expect(itemAt(main(toURL), [3])).toEqual({ label: "Blog", url: "#news" });
    expect(main(removeItem(toURL, "main", [3])).items).toHaveLength(3);
  });

  it("changes between section, page and legacy same-page URL without retaining conflicting fields", () => {
    const legacy = addItem(simple(), "main", [], { label: "Story", url: "#story" });
    const section = updateItem(legacy, "main", [3], { page: "about", anchor: "story" });
    expect(itemAt(main(section), [3])).toEqual({ label: "Story", page: "about", anchor: "story" });
    expect(itemAt(main(updateItem(section, "main", [3], { label: "Founder" })), [3]))
      .toEqual({ label: "Founder", page: "about", anchor: "story" });
    expect(itemAt(main(updateItem(section, "main", [3], { page: "about" })), [3]))
      .toEqual({ label: "Story", page: "about" });
    expect(itemAt(main(updateItem(section, "main", [3], { url: "#story" })), [3]))
      .toEqual({ label: "Story", url: "#story" });
  });

  it("moves within siblings only", () => {
    const d = simple();
    expect(labels(moveItem(d, "main", [0], 1))).toContain('"About"},{"label":"Home"');
    expect(labels(moveItem(d, "main", [0], -1))).toBe(labels(d));
    expect(labels(moveItem(d, "main", [2], 1))).toBe(labels(d));
  });

  it("indents under the previous sibling and outdents after the parent", () => {
    const d = simple();
    expect(canIndent(main(d), [0])).toBe(false);
    expect(canIndent(main(d), [1])).toBe(true);
    const nested = indentItem(d, "main", [2]); // Contact under About
    expect(itemAt(main(nested), [1, 0])?.label).toBe("Contact");
    expect(main(nested).items).toHaveLength(2);
    const back = outdentItem(nested, "main", [1, 0]);
    expect(main(back)).toEqual(main(d));
    expect(outdentItem(d, "main", [0])).toBe(d);
  });

  it("never nests deeper than three levels", () => {
    let d = simple();
    d = addItem(d, "main", [], { label: "Four", page: "home" }); // [3]
    d = indentItem(d, "main", [3]); // under Contact: [2,0]
    d = indentItem(d, "main", [2]); // Contact under About: [1,0], Four at [1,0,0]
    expect(itemAt(main(d), [1, 0, 0])?.label).toBe("Four");
    // Contact (2 levels high) has no previous sibling; Four cannot go deeper.
    d = addItem(d, "main", [1], { label: "Five", page: "home" }); // [1,1]
    expect(canIndent(main(d), [1, 1])).toBe(true); // under Contact: level 3
    const deeper = indentItem(d, "main", [1, 1]);
    expect(itemAt(main(deeper), [1, 0, 1])?.label).toBe("Five");
    expect(canIndent(main(deeper), [1, 0, 1])).toBe(false);
    expect(indentItem(deeper, "main", [1, 0, 1])).toBe(deeper);
  });

  it("places a complete branch under another parent even if that parent's position shifts", () => {
    const d = addItem(simple(), "main", [0], { label: "Story", page: "about", anchor: "story" });
    const result = placeUnder(d, main(d), [0], [2]);
    expect(result.path).toEqual([1, 0]);
    expect(itemAt(main(result.doc), [1, 0])?.label).toBe("Home");
    expect(itemAt(main(result.doc), [1, 0, 0])).toEqual({ label: "Story", page: "about", anchor: "story" });
    expect(main(d).items![0].label).toBe("Home");
  });

  it("refuses cycles and branches that would exceed maximum depth", () => {
    let d = addItem(simple(), "main", [0], { label: "Child", page: "about" });
    d = addItem(d, "main", [1], { label: "Destination", page: "about" });
    expect(canPlaceUnder(main(d), [0], [0, 0])).toBe(false);
    expect(canPlaceUnder(main(d), [0], [1, 0])).toBe(false);
    expect(placeUnder(d, main(d), [0], [0]).doc).toBe(d);
    expect(placeUnder(d, main(d), [0, 0], [1, 0]).path).toEqual([1, 0, 0]);
  });

  it("adds menus with valid IDs and removes only unused ones", () => {
    const d = simple();
    const r = addMenu(d, "Footer links");
    expect(r.id).toBe("footer-links");
    expect(addMenu(r.doc, "Footer links").id).toBe("footer-links-2");
    expect(addMenu(d, "!!").id).toBe("menu");
    expect(menuUses(d, "main")).toBeGreaterThan(0);
    expect(removeMenu(d, "main")).toBe(d);
    expect(removeMenu(r.doc, r.id).menus).toHaveLength(1);
  });
});
