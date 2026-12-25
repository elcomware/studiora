import { describe, expect, it } from "vitest";
import { readCopy, writeCopy } from "./canvasCopy";
import type { Doc } from "./doc";

const doc = {
  meta: { name: "Bakery", description: "By the sea" },
  pages: [{ id: "home", title: "Home", body: [
    { type: "button", props: { text: "Go" } },
    { type: "image", props: { caption: "Boats" } },
    { type: "heading", props: { text: "Hello", rich: "<strong>Hello</strong>" } },
  ] }],
  menus: [{ id: "main", items: [{ label: "About", items: [{ label: "Team" }], panel: { title: "Us" } }] }],
} as unknown as Doc;

describe("canvas copy", () => {
  it("writes the site title, menu labels and panels where they are kept", () => {
    expect(writeCopy(doc, "home", "", "site:title", { text: " New  name ", rich: "" }).meta.name).toBe("New name");
    const team = writeCopy(doc, "home", "", "menu:main/0/0:label", { text: "People", rich: "" });
    expect(readCopy(team, "home", "", "menu:main/0/0:label")?.text).toBe("People");
    const panel = writeCopy(doc, "home", "", "menu:main/0:panel.title", { text: "", rich: "" });
    expect(readCopy(panel, "home", "", "menu:main/0:panel.title")?.text).toBe("");
  });

  it("never empties a label a visitor needs, and ignores an unknown place", () => {
    expect(writeCopy(doc, "home", "", "menu:main/0:label", { text: "  ", rich: "" })).toBe(doc);
    expect(writeCopy(doc, "home", "", "site:title", { text: "", rich: "" })).toBe(doc);
    expect(readCopy(doc, "home", "", "menu:gone/0:label")).toBeUndefined();
  });
});
