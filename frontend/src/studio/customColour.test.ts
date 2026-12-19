import { describe, expect, it } from "vitest";
import { colourToken, normalHex, rgbToHex, hslToHex, hexToHsl } from "./customColour";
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
});
