import { describe, expect, it } from "vitest";
import { finderRank } from "./finderRanking";

describe("command finder ranking spike", () => {
  it("ranks exact control identity above contextual, translated and hidden search terms", () => {
    expect(finderRank("layout columns", { labels: ["Layout columns", "Colonnes de mise en page"] })).toBe(0);
    expect(finderRank("layout columns", { labels: ["Add container"], terms: "columns", context: "Layout boxes" })).toBe(3);
    expect(finderRank("colonnes de mise en page", { labels: ["Layout columns", "Colonnes de mise en page"] })).toBe(0);
    expect(finderRank("en-tête", { labels: ["Header", "En-tête de page"] })).toBe(1);
  });
  it("recovers a single substantial typo but not two independent errors or context-only typos", () => {
    expect(finderRank("siet colours", { labels: ["Site colours"] })).toBe(4);
    expect(finderRank("site colurs", { labels: ["Site colours"] })).toBe(4);
    expect(finderRank("site colourx", { labels: ["Site colours"] })).toBe(4);
    expect(finderRank("siet colurs", { labels: ["Site colours"] })).toBe(-1);
    expect(finderRank("lyout columns", { labels: ["Add container"], terms: "columns", context: "Layout boxes" })).toBe(-1);
    expect(finderRank("sve", { labels: ["Save"] })).toBe(-1);
    expect(finderRank(" ", { labels: ["Save"] })).toBe(-1);
  });
});
