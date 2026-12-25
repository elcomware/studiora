import { describe, expect, it } from "vitest";
import { menuEnglish, menuFrench, translateMenu, type MenuMessage } from "./menuMessages";

describe("menu dialog catalog", () => {
  it("covers the same keys and retains every parameter in French", () => {
    expect(Object.keys(menuFrench).sort()).toEqual(Object.keys(menuEnglish).sort());
    const params = (text: string) => [...text.matchAll(/\{([a-z][a-zA-Z]*)\}/g)].map((entry) => entry[1]).sort();
    for (const key of Object.keys(menuEnglish) as MenuMessage[]) {
      expect(params(menuFrench[key]), key).toEqual(params(menuEnglish[key]));
    }
  });
  it("names no platform and keeps an unknown parameter", () => {
    for (const message of [...Object.values(menuEnglish), ...Object.values(menuFrench)]) {
      expect(message).not.toMatch(/\b(WordPress|WooCommerce|Drupal|Joomla)\b/i);
    }
    expect(translateMenu("fr", "menu.expand", { name: "A {b}" })).toBe("Développer A {b}");
    expect(translateMenu("en", "menu.expand")).toBe("Expand {name}");
  });
});
