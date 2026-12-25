import { describe, expect, it } from "vitest";
import { french } from "./french";
import { english, formatSize, isInterfaceLocale, loadFrench, translate } from "./messages";

describe("interface catalog", () => {
  it("leaves adapter names and instructions to the target, not shared copy", () => {
    const names = /\b(WordPress|WooCommerce|Drupal|Joomla)\b/i;
    for (const catalog of [english, french]) {
      for (const [key, message] of Object.entries(catalog)) {
        expect(message, key).not.toMatch(names);
      }
    }
  });
  it("covers the same keys and retains every parameter in French", () => {
    expect(Object.keys(french).sort()).toEqual(Object.keys(english).sort());
    const params = (text: string) => [...text.matchAll(/\{([a-z][a-zA-Z]*)\}/g)].map((entry) => entry[1]).sort();
    for (const key of Object.keys(english) as (keyof typeof english)[]) {
      expect(params(french[key]), key).toEqual(params(english[key]));
    }
  });
  it("preserves a project name without translating or re-interpreting it", async () => {
    expect(translate("fr", "project.openNamed", { name: "x" })).toBe("Open project x");
    await loadFrench();
    const name = "Un projet {custom}";
    expect(translate("fr", "project.openNamed", { name })).toBe("Ouvrir le projet Un projet {custom}");
    expect(translate("en", "project.openNamed", { name })).toBe("Open project Un projet {custom}");
  });
  it("explains only ribbon commands that exist", () => {
    const sources = Object.values(import.meta.glob<string>("../studio/{tabs,Studio}.{ts,tsx}", { query: "?raw", import: "default", eager: true })).join("\n");
    // These ids are built from a type, side or region.
    const built = /^(insert|region-(before|after)|post-view)-/;
    for (const key of Object.keys(english).filter(key => key.startsWith("tip."))) {
      const id = key.slice(4);
      if (!built.test(id)) expect(sources, key).toContain(`"${id}"`);
    }
  });
  it("uses the interface locale for numbers and rejects unset locales", () => {
    expect(isInterfaceLocale("fr")).toBe(true);
    expect(isInterfaceLocale("fr-CA")).toBe(false);
    expect(isInterfaceLocale(null)).toBe(false);
    expect(formatSize("fr", 1280)).toBe("1 280");
    expect(formatSize("en", 1280)).toBe("1,280");
  });
});
