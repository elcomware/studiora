import { expect, test } from "vitest";
import { plain } from "./InspectorFind";

test("a setting is found without its capitals and accents", () => {
  expect(plain("Épaisseur du CONTOUR")).toBe("epaisseur du contour");
  expect(plain("Letter Spacing")).toBe("letter spacing");
});
