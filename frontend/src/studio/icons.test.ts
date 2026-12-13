import { describe, expect, it } from "vitest";
import { iconInk, iconNames } from "./icons";

describe("icon colours", () => {
  it("gives every icon its own ink colour", () => {
    expect(iconNames.filter((n) => !iconInk(n))).toEqual([]);
  });
  it("uses more than one colour across the set", () => {
    expect(new Set(iconNames.map(iconInk)).size).toBeGreaterThan(8);
  });
});
