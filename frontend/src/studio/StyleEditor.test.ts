import { expect, it } from "vitest";
import { readableMeasure } from "./StyleEditor";

it("shows a browser's measurements the way a person would type them", () => {
  expect(readableMeasure("28.7969px")).toBe("28.8px");
  expect(readableMeasure("9.59999px 19.2px")).toBe("9.6px 19.2px");
  expect(readableMeasure("720px")).toBe("720px");
  expect(readableMeasure("rgb(17, 17, 17)")).toBe("#111111");
  expect(readableMeasure("rgba(0, 0, 0, 0)")).toBe("transparent");
  expect(readableMeasure("rgba(0, 0, 0, 0.5)")).toBe("rgba(0, 0, 0, 0.5)");
  expect(readableMeasure("static")).toBe("static");
});
