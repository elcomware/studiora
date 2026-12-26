import { describe, expect, it } from "vitest";
import { addOnProblem, addOnText, problemCodes } from "./addOnsCopy";
import activation from "../../internal/application/activation/activation.go?raw";

describe("Add-ons texts", () => {
  it("words every problem the app can report", () => {
    const codes = [...activation.matchAll(/^\tProblem\w+\s+= "(\w+)"/gm)].map((match) => match[1]);
    expect(codes.length).toBeGreaterThan(8);
    for (const code of codes) expect(problemCodes, code).toContain(code);
  });
  it("says something for a code of a newer service", () => {
    expect(addOnProblem("fr", "something_new")).toBe(addOnProblem("fr", "other"));
  });
  it("fills in names as they are", () => {
    expect(addOnText("en", "saved", { path: "/home/a/$&{path}" })).toBe("Request file saved: /home/a/$&{path}");
  });
});
