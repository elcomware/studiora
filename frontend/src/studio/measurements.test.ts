import { describe, expect, it } from "vitest";
import { acceptsMeasurement, convertUnit, normalizeMeasurement, stepMeasurement, unitOf, unitsFor } from "./measurements";

describe("measurement control", () => {
  it("steps in the entered CSS unit and derives an unset width from the canvas", () => {
    expect(stepMeasurement("10.4rem", 1, { kind: "length" })).toBe("10.5rem");
    expect(stepMeasurement("50%", -1, { kind: "length" })).toBe("49%");
    expect(stepMeasurement("", 1, { kind: "length", fallback: "320px" })).toBe("321px");
    expect(stepMeasurement("0px", -1, { kind: "length" })).toBe("0px");
    expect(normalizeMeasurement("24", "length")).toBe("24px");
    expect(normalizeMeasurement("24%", "length")).toBe("24%");
  });

  it("handles spacing shorthands and design tokens without inventing a value for auto", () => {
    const options = { kind: "box", allowNegative: true, resolve: (value: string) => value === "small" ? "1rem" : value } as const;
    expect(stepMeasurement("small 2px", 1, options)).toBe("1.1rem 3px");
    expect(stepMeasurement("0 auto", 1, options)).toBeNull();
    expect(stepMeasurement("1px -2px", -1, options)).toBe("0px -3px");
  });

  it("accepts typed degrees and refuses what would stop a save", () => {
    expect(normalizeMeasurement("90deg", "turn")).toBe("90");
    expect(normalizeMeasurement(".5rem -.25em", "box")).toBe("0.5rem -0.25em");
    expect(normalizeMeasurement("-45°", "angle")).toBe("-45");
    for (const [value, kind] of [["", "turn"], ["359", "turn"], ["-180", "angle"], ["1.6", "number"], ["24px", "length"], ["small auto", "box"], ["-3", "integer"]] as const)
      expect(acceptsMeasurement(value, kind), value).toBe(true);
    for (const [value, kind] of [["360", "turn"], ["-1", "turn"], ["12.5", "angle"], ["-", "angle"], ["16", "number"], ["12q", "length"], ["1px 2x", "box"]] as const)
      expect(acceptsMeasurement(value, kind), value).toBe(false);
  });

  it("keeps rotation and unitless line height inside their valid ranges", () => {
    expect(stepMeasurement("175", 1, { kind: "angle" })).toBe("180");
    expect(stepMeasurement("-180", -1, { kind: "angle" })).toBe("-180");
    expect(stepMeasurement("357", 1, { kind: "turn" })).toBe("359");
    expect(stepMeasurement("3", -1, { kind: "turn" })).toBe("0");
    expect(stepMeasurement("1.2", 1, { kind: "number" })).toBe("1.3");
    expect(stepMeasurement("9.95", 1, { kind: "number" })).toBeNull();
    expect(stepMeasurement("9.95", -1, { kind: "number" })).toBe("9.85");
  });

  it("takes ten steps at once within the same limits", () => {
    expect(stepMeasurement("240px", 10, { kind: "length" })).toBe("250px");
    expect(stepMeasurement("4px", -10, { kind: "length" })).toBe("0px");
    expect(stepMeasurement("1rem", 10, { kind: "length" })).toBe("2rem");
    expect(stepMeasurement("175", 10, { kind: "angle" })).toBe("180");
  });

  it("changes the unit without changing the size where the two have a fixed ratio", () => {
    expect(convertUnit("24px", "rem")).toBe("1.5rem");
    expect(convertUnit("1.5rem", "px")).toBe("24px");
    expect(convertUnit("640px", "%")).toBe("100%");
    expect(convertUnit("40%", "vw")).toBe("40vw");
    expect(convertUnit("auto", "px")).toBeNull();
    expect(unitOf("1.5rem")).toBe("rem");
    expect(unitOf("small")).toBe("");
    for (const kind of ["length", "box", "fontSize"] as const)
      for (const unit of unitsFor(kind)) expect(acceptsMeasurement(convertUnit("10px", unit)!, kind), `${kind} ${unit}`).toBe(true);
  });
});
