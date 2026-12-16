import raw from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import type { DNode, Doc } from "./doc";
import { heroPatternIds, makeHeroPattern } from "./heroPatternModel";

function flat(root: DNode): DNode[] {
  return [root, ...(root.children ?? []).flatMap(flat)];
}

const media = { poster: "assets/workshop.webp", video: "assets/workshop.webm" };

describe("existing Hero gallery supports optional work in each composition", () => {
  it.each(heroPatternIds)("keeps a single chosen badge and two ordinary CTA destinations in %s", (variant) => {
    const design = JSON.parse(raw) as Doc;
    const nodes = flat(makeHeroPattern(variant, design, "home", media, { badge: " Summer workshop ", secondaryPage: "contact" }));
    expect(nodes.filter(n => n.type === "paragraph" && n.props?.text === "Summer workshop")).toHaveLength(1);
    expect(nodes.filter(n => n.type === "heading")).toHaveLength(1);
    expect(nodes.filter(n => n.type === "button").map(n => [n.props?.text, n.props?.page])).toEqual([
      ["Explore", "about"],
      ["Contact", "contact"],
    ]);
    const untouched = flat(makeHeroPattern(variant, design, "home", media));
    expect(untouched.filter(n => n.type === "button")).toHaveLength(1);
    expect(untouched.filter(n => n.props?.text === "Summer workshop")).toHaveLength(0);
  });

  it("never adds the current, primary, draft or wrong-language page as secondary", () => {
    const doc = JSON.parse(raw) as Doc;
    const contact = doc.pages!.find(p => p.id === "contact")!;
    doc.site = { ...doc.site, locales: [{ tag: "fr", label: "Français" }] };
    doc.pages!.push(
      { ...contact, id: "draft", title: "A hidden draft", status: "draft" },
      { ...contact, id: "fr", title: "Page française", language: "fr", translationOf: "contact" },
    );
    for (const id of ["home", "about", "draft", "fr"]) {
      const nodes = flat(makeHeroPattern("split", doc, "home", media, { secondaryPage: id }));
      expect(nodes.filter(n => n.type === "button").map(n => n.props?.page)).toEqual(["about"]);
    }
  });
});
