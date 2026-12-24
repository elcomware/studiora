import { describe, expect, it } from "vitest";
import { normalizeMeasurement, stepMeasurement } from "./measurements";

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

  it("keeps rotation and unitless line height inside their valid ranges", () => {
    expect(stepMeasurement("175", 1, { kind: "angle" })).toBe("180");
    expect(stepMeasurement("-180", -1, { kind: "angle" })).toBe("-180");
    expect(stepMeasurement("357", 1, { kind: "turn" })).toBe("359");
    expect(stepMeasurement("3", -1, { kind: "turn" })).toBe("0");
    expect(stepMeasurement("1.2", 1, { kind: "number" })).toBe("1.3");
    expect(stepMeasurement("9.95", 1, { kind: "number" })).toBeNull();
    expect(stepMeasurement("9.95", -1, { kind: "number" })).toBe("9.85");
  });
});
