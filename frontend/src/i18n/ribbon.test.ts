import { describe, expect, it } from "vitest";
import { ribbonCaption, searchable } from "./ribbon";

describe("localized ribbon search", () => {
  it("translates known captions without renaming an unknown one", () => {
    expect(ribbonCaption("fr", "Mega menu")).toBe("Méga menu");
    expect(ribbonCaption("en", "Mega menu")).toBe("Mega menu");
    expect(ribbonCaption("fr", "An unknown caption")).toBe("An unknown caption");
  });
  it("does not require accents to find localized commands", () => {
    expect(searchable("ÉLÉMENTS Méga menu")).toBe("elements mega menu");
  });
});
