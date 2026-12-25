import { expect, it } from "vitest";
import { exportFrench } from "./exportFrench";

const sources = Object.values(import.meta.glob("../../../internal/adapters/targets/**/*.go", { query: "?raw", import: "default", eager: true })).join("\n");

it("translates report lines the exporters still write", () => {
  expect(Object.keys(exportFrench).filter((message) => !sources.includes(JSON.stringify(message)))).toEqual([]);
});
