import { expect, it } from "vitest";
import { exportFrench, exportInFrench } from "./exportFrench";

const sources = Object.values(import.meta.glob(["../../../internal/adapters/targets/**/*.go", "../../../internal/application/studio/export_languages.go"], { query: "?raw", import: "default", eager: true })).join("\n");

it("translates report lines the exporters still write", () => {
  expect(Object.keys(exportFrench).filter((message) => !sources.includes(JSON.stringify(message)))).toEqual([]);
});

it("translates the lines about a language on the page", () => {
  const core = Object.values(import.meta.glob("../../../internal/domain/design/translations.go", { query: "?raw", import: "default", eager: true })).join("\n");
  const lines = ["%s is still being prepared, so visitors do not get it. Turn it on in the language bar when it is ready.",
    "%s: texts not translated yet: %d. Visitors see the original words there.",
    "%s: translations to check again: %d. Their original changed, or they are not finished."];
  for (const line of lines) {
    expect(core).toContain(line);
    expect(exportInFrench(line.replace("%s", "Français").replace("%d", "3"))).toMatch(/Français.*visiteurs/);
  }
  expect(exportInFrench("Unknown line")).toBe("Unknown line");
});
