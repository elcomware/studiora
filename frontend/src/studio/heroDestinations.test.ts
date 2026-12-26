import raw from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import testDesigns from "../../e2e/fixtures/designs-pack.js";
import { designHost } from "./designPack";
import type { DNode, Doc } from "./doc";
import type { HeroExtras } from "./heroDestinations";

function flat(root: DNode): DNode[] {
  return [root, ...(root.children ?? []).flatMap(flat)];
}
const { heroes } = testDesigns(designHost);
const buttons = (doc: Doc, pageId: string, extras: HeroExtras = {}, hero = heroes[0]) =>
  flat(hero.make(doc, pageId, { still: "assets/workshop.webp", clip: "assets/workshop.webm" }, extras))
    .filter((node) => node.type === "button").map((node) => [node.props?.text, node.props?.page ?? node.props?.url]);

describe("what a hero pattern learns from the app", () => {
  it.each(heroes)("gives $id the chosen badge and two destinations", (hero) => {
    const doc = JSON.parse(raw) as Doc;
    const nodes = flat(hero.make(doc, "home", {}, { badge: " Summer workshop ", secondaryPage: "contact" }));
    expect(nodes.filter((node) => node.props?.text === "Summer workshop")).toHaveLength(1);
    expect(buttons(doc, "home", { secondaryPage: "contact" }, hero)).toEqual([["Explore", "about"], ["Contact", "contact"]]);
    expect(buttons(doc, "home", {}, hero)).toHaveLength(1);
  });

  it("never offers the current, primary, draft or wrong-language page as secondary", () => {
    const doc = JSON.parse(raw) as Doc;
    const contact = doc.pages!.find(p => p.id === "contact")!;
    doc.site = { ...doc.site, locales: [{ tag: "fr", label: "Français" }] };
    doc.pages!.push(
      { ...contact, id: "draft", title: "A hidden draft", status: "draft" },
      { ...contact, id: "fr", title: "Page française", language: "fr", translationOf: "contact" },
    );
    for (const id of ["home", "about", "draft", "fr"]) {
      expect(buttons(doc, "home", { secondaryPage: id })).toEqual([["Explore", "about"]]);
    }
  });

  it("follows the language of the page, not of the app, and marks a missing destination", () => {
    const doc = JSON.parse(raw) as Doc;
    const [home, about] = doc.pages!;
    doc.site = { ...doc.site, locales: [{ tag: "fr", label: "Français" }] };
    doc.pages!.push(
      { ...home, id: "accueil", title: "Accueil", language: "fr", translationOf: home.id, home: undefined },
      { ...about, id: "a-propos", title: "À propos", language: "fr", translationOf: about.id },
    );
    expect(buttons(doc, "accueil")).toEqual([["Découvrir", "a-propos"]]);
    doc.pages = [home];
    expect(buttons(doc, "home")).toEqual([["Explore", "#"]]);
  });
});
