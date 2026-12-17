import { describe, expect, it } from "vitest";
import { guidePositions, layoutGuidePreset, readLayoutGuideMargins, validLayoutGuideMargin } from "./layoutGuide";

describe("editor layout guide", () => {
  it("chooses the designated column count for each preset", () => {
    expect([1280, 820, 390].map(w => layoutGuidePreset(w).columns)).toEqual([12, 8, 4]);
  });
  it("leaves equal margins with precise positions and no accumulated remainder", () => {
    const positions = guidePositions(390, 4, 24);
    expect(positions).toEqual([24, 109.5, 195, 280.5, 366]);
    expect(guidePositions(1280, 12, 64)[12]).toBe(1216);
    expect(guidePositions(820, 8, 36)).toHaveLength(9);
  });
  it("rejects unsafe edits and preserves valid legacy preference bits without coercion", () => {
    expect(readLayoutGuideMargins({ desktop: 60, tablet: "3", mobile: -1 })).toEqual({ desktop: 60, tablet: 32, mobile: 16 });
    expect(readLayoutGuideMargins(null)).toEqual({ desktop: 48, tablet: 32, mobile: 16 });
    expect([NaN, -1, 98, 0.5, "8"].map(v => validLayoutGuideMargin(v, 390))).toEqual([false, false, false, false, false]);
    expect(validLayoutGuideMargin(0, 390)).toBe(true);
    expect(guidePositions(390, 4, 196)).toEqual([]);
  });
});
