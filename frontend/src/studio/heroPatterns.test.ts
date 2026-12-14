import { describe, expect, it } from "vitest";
import { getNode, insert, type Doc, type DNode } from "./doc";
import { makeHeroPattern } from "./heroPatternModel";

const poster = "assets/original-still.webp", video = "assets/original-motion.webm";
function fixture(): Doc {
  return {
    schema: 1, revision: 3,
    meta: { name: "North studio", author: "", version: "0.1.0", description: "" },
    tokens: {
      colors: [{ slug: "berry", name: "Berry", value: "#21191d" }, { slug: "linen", name: "Linen", value: "#faf6ea" }],
      fonts: null, fontSizes: null, contentWidth: "62rem", wideWidth: "85rem",
      base: { text: "berry", background: "linen", font: "", lineHeight: "1.5" },
    },
    parts: null, templates: null, menus: null,
    pages: [
      { id: "home", slug: "", title: "Home", status: "publish", home: true, nodes: [{ type: "paragraph", props: { text: "Keep me" } }] },
      { id: "draft", slug: "draft", title: "Draft", status: "draft", nodes: null },
      { id: "work", slug: "work", title: "Work", status: "publish", nodes: null },
      { id: "accueil", slug: "accueil", title: "Accueil", status: "publish", language: "fr", translationOf: "home", nodes: null },
      { id: "projets", slug: "projets", title: "Projets", status: "publish", language: "fr", translationOf: "work", nodes: null },
    ],
    site: { language: "en", locales: [{ tag: "fr", label: "Français" }] },
  };
}
function nodes(root: DNode): DNode[] {
  return [root, ...(root.children ?? []).flatMap(nodes)];
}

describe("editable hero section patterns", () => {
  it("uses separately editable still and motion layers so the poster does not hide the video", () => {
    const hero = makeHeroPattern("cinematic", fixture(), "home", { poster, video });
    expect(hero.type).toBe("group");
    expect(hero.props).toMatchObject({ tag: "section", backgroundImage: poster, backgroundSize: "cover" });
    expect(hero.props).not.toHaveProperty("backgroundVideo");
    const motion = hero.children![0];
    expect(motion.props).toMatchObject({ backgroundVideo: video, gradientFrom: "berry", gradientTo: "berry" });
    expect(motion.props).not.toHaveProperty("backgroundImage");
    expect(nodes(hero).map((node) => node.type)).not.toContain("slideshow");
    expect(nodes(hero).find((node) => node.type === "heading")?.props).toHaveProperty("fontSize@desktop");
    expect(nodes(hero).find((node) => node.type === "button")?.props).toMatchObject({ page: "work" });
  });

  it("leaves the current site untouched and inserts the split pattern as normal columns and image", () => {
    const doc = fixture();
    const before = JSON.stringify(doc);
    const hero = makeHeroPattern("split", doc, "home", { poster });
    const edit = insert(doc, "page:home", hero, 0)!;
    expect(edit.path).toBe("page:home/0");
    expect(getNode(edit.doc, "page:home/1")?.props?.text).toBe("Keep me");
    expect(getNode(edit.doc, "page:home/0/0")?.type).toBe("columns");
    expect(nodes(hero).find((node) => node.type === "image")?.props?.src).toBe(poster);
    expect(JSON.stringify(doc)).toBe(before);
  });

  it("chooses example copy and a published CTA by site content locale, not the interface language", () => {
    const hero = makeHeroPattern("editorial", fixture(), "accueil");
    expect(nodes(hero).find((node) => node.type === "heading")?.props?.text).toBe("Une idée qui mérite d’être partagée");
    expect(nodes(hero).find((node) => node.type === "button")?.props).toMatchObject({ page: "projets", text: "Découvrir" });
    expect(nodes(hero).some((node) => node.type === "image")).toBe(false);
  });

  it("keeps the CTA editable and marks its URL placeholder when a destination is not available", () => {
    const doc = fixture();
    doc.pages = [doc.pages![0]];
    const hero = makeHeroPattern("editorial", doc, "home");
    expect(nodes(hero).find((node) => node.type === "button")?.props).toMatchObject({ url: "#" });
  });
});
