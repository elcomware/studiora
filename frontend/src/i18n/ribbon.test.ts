import simpleJSON from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { addPostTemplates, findFirst, type Doc } from "../studio/doc";
import { studioTabs, type TabContext } from "../studio/tabs";
import { commandMatcher, searchable } from "./ribbon";
import { ribbonCaption } from "./ribbonFrench";

describe("localized ribbon search", () => {
  it("translates known captions without renaming an unknown one", () => {
    expect(ribbonCaption("fr", "Mega menu")).toBe("Méga menu");
    expect(ribbonCaption("en", "Mega menu")).toBe("Mega menu");
    expect(ribbonCaption("fr", "An unknown caption")).toBe("An unknown caption");
  });
  it("does not require accents to find localized commands", () => {
    expect(searchable("ÉLÉMENTS Méga menu")).toBe("elements mega menu");
    expect(commandMatcher("en-tete mega")("Header", "En-tête", "Méga menu")).toBe(true);
    expect(commandMatcher("elements mega")("Éléments", "Méga menu")).toBe(true);
    expect(commandMatcher("header mega")("Header", "En-tête", "Méga menu")).toBe(true);
    expect(commandMatcher("missing")("Éléments", "Méga menu")).toBe(false);
    expect(commandMatcher("  ")("Éléments", "Méga menu")).toBe(false);
  });
});

it("localizes all reported French ribbon gaps without changing English search labels", () => {
  const phrases: Record<string, string> = {
    "2 cells": "2 cellules", "3 cells": "3 cellules", "4 cells": "4 cellules",
    "Footer columns": "Colonnes du pied de page", "Social icons": "Icônes des réseaux sociaux",
    "Arrows and dots": "Flèches et points", "Fixed": "Fixe", "Overlay on phones": "Superposition sur mobile",
    "Select header": "Sélectionner l’en-tête", "Select menu": "Sélectionner le menu",
    "Select footer": "Sélectionner le pied de page", "Submenus": "Sous-menus", "Timing": "Durée des diapositives",
  };
  for (const [source, translation] of Object.entries(phrases)) {
    expect.soft(ribbonCaption("fr", source), source).toBe(translation);
    expect(ribbonCaption("en", source), source).toBe(source);
    expect(commandMatcher(source)(ribbonCaption("en", source), translation), source).toBe(true);
  }
});

it("leaves no ribbon label in English for a French interface", () => {
  // Words that are the same in both languages.
  const same = new Set(["Image", "Images", "Description", "Navigation", "Transition", "Position", "Pagination", "Texture", "Date", "Code",
    "Favicon", "Menu", "Pages", "Page", "Type", "Style", "Styles", "Mobile", "Sections", "Site", "Logo", "Structure", "Orientation"]);
  const nothing = () => {};
  const simple: Doc = JSON.parse(simpleJSON);
  const posts = addPostTemplates(JSON.parse(simpleJSON))!;
  const left = new Set<string>();
  for (const [doc, selected, postView] of [
    [simple, "", ""], [simple, findFirst(simple, "page:home", "heading"), ""], [simple, "part:header/0", ""], [posts, "", "single"],
  ] as const) {
    const tabs = studioTabs({
      doc, page: doc.pages?.[0], selected, select: nothing, showPanel: nothing, edit: nothing, addPage: nothing, duplicatePage: () => {}, deletePage: nothing,
      insertElement: nothing, openContainers: nothing, clipboard: null, copy: nothing, paste: nothing, saveToLibrary: nothing,
      openLibrary: nothing, openDividerGallery: nothing, postView, setPostView: nothing,
    } as TabContext);
    for (const tab of tabs) for (const group of tab.groups)
      for (const label of [tab.label, group.label, ...group.commands.map(command => command.label)])
        if (ribbonCaption("fr", label) === label && !same.has(label)) left.add(`${tab.label} › ${label}`);
  }
  expect([...left]).toEqual([]);
});
