import { describe, expect, it } from "vitest";
import { commandMatcher, ribbonCaption, searchable } from "./ribbon";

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
