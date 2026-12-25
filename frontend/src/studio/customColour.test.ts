import { describe, expect, it } from "vitest";
import { colourToken, normalColour, normalHex, opacityOf, opaquePart, withOpacity, rgbToHex, hslToHex, hexToHsl, hexToHsv, hsvToHex } from "./customColour";
import type { Doc } from "./doc";

describe("custom colour", () => {
  it("accepts only whole RGB bytes or valid HSL and hex, never arbitrary CSS", () => {
    expect(normalHex(" #A5f ")).toBe("#aa55ff");
    expect(normalHex("#AABBCC")).toBe("#aabbcc");
    expect(normalHex("var(--anything)")).toBeUndefined();
    expect(normalHex("#aabbcc88")).toBeUndefined();
    expect(rgbToHex(["255", "16", "0"])).toBe("#ff1000");
    expect(rgbToHex(["", "16", "0"])).toBeUndefined();
    expect(rgbToHex(["256", "16", "0"])).toBeUndefined();
    expect(hslToHex(["240", "100", "50"])).toBe("#0000ff");
    expect(hslToHex(["360", "100", "25"])).toBe("#800000");
    expect(hslToHex(["240", "101", "50"])).toBeUndefined();
    expect(hexToHsl("#0000ff")).toEqual([240, 100, 50]);
  });
  it("reuses an exact colour and otherwise creates a token without changing existing ones", () => {
    const doc = { tokens: { colors: [
      { slug: "paper", name: "Paper", value: "#ABCDEF" },
      { slug: "custom-112233", name: "Slate", value: "#987654" },
    ] } } as Doc;
    expect(colourToken(doc, "#abcdef")).toEqual({ doc, slug: "paper" });
    const result = colourToken(doc, "#112233")!;
    expect(result.slug).toBe("custom-112233-2");
    expect(result.doc.tokens.colors).toEqual([...doc.tokens.colors!, { slug: result.slug, name: "#112233", value: "#112233" }]);
    expect(doc.tokens.colors).toHaveLength(2);
    expect(colourToken(doc, "anything")).toBeUndefined();
  });
  it("adds opacity as two more digits and drops them again at 100%", () => {
    expect(withOpacity("#112233", 50)).toBe("#11223380");
    expect(withOpacity("#112233", 100)).toBe("#112233");
    expect(withOpacity("#112233", 0)).toBe("#11223300");
    for (let percent = 0; percent <= 100; percent++) expect(opacityOf(withOpacity("#112233", percent))).toBe(percent);
    expect(normalColour("#AABBCC80")).toBe("#aabbcc80");
    expect(normalColour("#AABBCCFF")).toBe("#aabbcc");
    expect(normalColour("#aabbcc8")).toBeUndefined();
    expect(opaquePart("#aabbcc80")).toBe("#aabbcc");
    const result = colourToken({ tokens: { colors: [{ slug: "ink", name: "Ink", value: "#112233" }] } } as Doc, "#11223380")!;
    expect(result.doc.tokens.colors![1]).toEqual({ slug: "custom-11223380", name: "#112233 · 50%", value: "#11223380" });
  });
});

it("turns a hue, strength and brightness into the same colour and back", () => {
  for (const hex of ["#336699", "#ff0000", "#00ff80", "#ffffff", "#000000", "#7f7f7f", "#d9a85b"]) expect(hsvToHex(hexToHsv(hex))).toBe(hex);
  expect(hexToHsv("#336699").map((n) => Math.round(n * 100) / 100)).toEqual([210, .67, .6]);
});
