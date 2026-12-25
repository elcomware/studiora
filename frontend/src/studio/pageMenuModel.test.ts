import { describe, expect, it } from "vitest";
import simpleJSON from "../../../starters/designs/simple.json?raw";
import { removePage, updatePage, type Doc } from "./doc";
import { appendPageToMenu, menuParents, pageMenuPlacements, pageMenuSections } from "./pageMenuModel";

function fixture(): Doc {
  const doc = JSON.parse(simpleJSON) as Doc;
  doc.pages!.push({ id: "projects", slug: "projects", title: "Selected projects", status: "publish", nodes: [] });
  doc.menus!.push({
    id: "footer", name: "Footer", items: [
      { label: "Discover", url: "#discover", items: [
        { label: "Our work", url: "#work", items: [{ label: "Archive", url: "#archive" }] },
      ] },
      { label: "Contact us", page: "contact" },
    ],
  });
  return doc;
}

describe("place a page in navigation", () => {
  it("names the pages whose sections hold a page", () => {
    const doc = fixture();
    const inside = [{ label: "Selected projects", page: "projects" }];
    doc.menus!.push({ id: "top", name: "Top", items: [
      { label: "Home", page: "home", items: inside }, { label: "Contact", page: "contact", items: inside },
      { label: "Elsewhere", url: "#", items: inside }, { label: "Selected projects", page: "projects" },
    ] });
    expect(pageMenuSections(doc, "projects")).toEqual(["home", "contact"]);
  });

  it("appends a page link at top level and leaves every existing item intact", () => {
    const doc = fixture();
    const next = appendPageToMenu(doc, "projects", "main", []);
    expect(next.menus![0].items).toEqual([...doc.menus![0].items!, { label: "Selected projects", page: "projects" }]);
    expect(next.menus![1]).toEqual(doc.menus![1]);
    expect(next.pages).toEqual(doc.pages);
    expect(pageMenuPlacements(next, "projects")).toEqual([{ menuId: "main", menuName: next.menus![0].name, labels: ["Selected projects"], path: [3] }]);
  });

  it("appends after sibling items and reports the complete submenu path", () => {
    const doc = fixture();
    const next = appendPageToMenu(doc, "projects", "footer", [0, 0]);
    expect(next.menus![1].items![0].items![0].items).toEqual([
      { label: "Archive", url: "#archive" },
      { label: "Selected projects", page: "projects" },
    ]);
    expect(pageMenuPlacements(next, "projects")[0].labels).toEqual(["Discover", "Our work", "Selected projects"]);
    expect(menuParents(doc, doc.menus![1]).map((parent) => parent.path)).toEqual([[0], [0, 0], [1]]);
  });

  it("permits another menu but never adds a duplicate link in the same menu", () => {
    const doc = appendPageToMenu(fixture(), "projects", "footer", [0]);
    expect(appendPageToMenu(doc, "projects", "footer", [])).toBe(doc);
    expect(pageMenuPlacements(appendPageToMenu(doc, "projects", "main", []), "projects")).toHaveLength(2);
    expect(appendPageToMenu(doc, "home", "main", [1])).toBe(doc);
  });

  it("does not mistake a link to one section for a link to the page itself", () => {
    const doc = fixture();
    doc.menus![0].items!.push({ label: "A section", page: "projects", anchor: "projects-list" });
    expect(pageMenuPlacements(doc, "projects")).toEqual([]);
    expect(pageMenuPlacements(appendPageToMenu(doc, "projects", "main", []), "projects")).toHaveLength(1);
  });

  it("refuses a stale parent, an absent menu, too much nesting, and draft links", () => {
    const doc = fixture();
    expect(appendPageToMenu(doc, "projects", "deleted", [])).toBe(doc);
    expect(appendPageToMenu(doc, "projects", "footer", [0, 8])).toBe(doc);
    expect(appendPageToMenu(doc, "projects", "footer", [0, 0, 0])).toBe(doc);
    doc.pages!.find(({ id }) => id === "about")!.status = "draft";
    expect(menuParents(doc, doc.menus![0]).map(({ path }) => path)).not.toContainEqual([1]);
    expect(appendPageToMenu(doc, "projects", "main", [1])).toBe(doc);
    doc.pages!.find(({ id }) => id === "projects")!.status = "draft";
    expect(appendPageToMenu(doc, "projects", "footer", [])).toBe(doc);
  });
});

describe("a page that belongs to another page's menu item", () => {
  const doc = {
    schema: 28,
    pages: ["home", "projects", "well"].map((id) => ({ id, slug: id, title: id, status: "publish", home: id === "home", nodes: [] })),
    menus: [{ id: "main", name: "Main", items: [{ label: "Start", page: "home", panel: { caption: "Read", captionPage: "projects" } }] }],
  } as unknown as Doc;

  it("stores the choice, clears it, and forgets a removed page", () => {
    const owned = updatePage(doc, "well", { belongsTo: "projects" });
    expect(owned.pages![2]!.belongsTo).toBe("projects");
    expect(updatePage(owned, "well", { belongsTo: "" }).pages![2]).not.toHaveProperty("belongsTo");
    const without = removePage(owned, "projects");
    expect(without.pages!.find((page) => page.id === "well")).not.toHaveProperty("belongsTo");
    expect(JSON.stringify(without.menus)).not.toContain("projects");
    expect(without.menus![0]!.items![0]!.panel!.caption).toBe("Read");
  });
});
