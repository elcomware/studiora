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
