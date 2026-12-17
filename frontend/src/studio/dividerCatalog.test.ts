import { expect, it } from "vitest";
import glyphs from "../../../internal/domain/design/icons.json";
import { dividerFamilies, dividerNode, dividerRecipes, matchesDividerSearch, retainDividerStyle } from "./dividerCatalog";

it("creates sixty distinct usable recipes with localized copy and valid glyph names", () => {
  expect(dividerRecipes).toHaveLength(60);
  expect(new Set(dividerRecipes.map(item => item.id)).size).toBe(60);
  expect(new Set(dividerRecipes.map(item => JSON.stringify(dividerNode(item, false)))).size).toBe(60);
  expect(dividerFamilies.map(f => dividerRecipes.filter(item => item.family === f).length)).toEqual([12,10,10,12,8,8]);
  for (const recipe of dividerRecipes) {
    if (recipe.family === "icons") expect(recipe.props.dividerIcon).toBeOneOf(Object.keys(glyphs));
    expect(recipe.name.every(label => label.trim())).toBe(true);
    if (recipe.family === "text") expect(dividerNode(recipe,true).props?.dividerText?.trim()).toBeTruthy();
  }
});

it("finds local names and tags without attaching a palette override to a recipe", () => {
  const diamond = dividerRecipes.find(item => item.id === "decorative-diamonds")!;
  const heart = dividerRecipes.find(item => item.id === "icons-heart")!;
  expect(matchesDividerSearch(diamond, "Decorative", "GOLD, diamond", false)).toBe(true);
  expect(matchesDividerSearch(diamond, "Décoratifs", "dore losange", true)).toBe(true);
  expect(matchesDividerSearch(diamond, "Décoratifs", "gold diamond", true)).toBe(false);
  expect(matchesDividerSearch(heart, "Icônes", "coeur icones", true)).toBe(true);
  expect(matchesDividerSearch(heart, "Icons", "  ", false)).toBe(true);
  expect(dividerNode(diamond, false).props).toEqual({ dividerKind: "decorative", dividerOrnament: "diamonds" });
});

it("retains shared author styling without leaking incompatible center content", () => {
  const line = dividerNode(dividerRecipes[0], false);
  const replaced = retainDividerStyle(line, {type:"separator",props:{dividerKind:"text",dividerText:"A chapter",boxWidth:"40%",color:"ink",margin:"0.75rem",anchor:"chapter"}});
  expect(replaced.props).toMatchObject({boxWidth:"40%", color:"ink", margin:"0.75rem",anchor:"chapter",dividerKind:"line"});
  expect(replaced.props?.dividerText).toBeUndefined();
});

it("keeps compatible divider spacing and alignment without carrying a previous ornament or asset", () => {
  const before = { type: "separator", props: { dividerKind: "image", dividerImage: "assets/my-ornament.webp", dividerAlign: "end",
    dividerGap: "wide-space", boxWidth: "66%", color: "accent", dividerTopic: "true" } };
  const chapter = dividerNode(dividerRecipes.find(item => item.id === "text-chapter")!, false);
  const changed = retainDividerStyle(chapter, before);
  expect(changed.props).toEqual({ dividerKind: "text", dividerText: "Chapter I", dividerAlign: "end", dividerGap: "wide-space",
    boxWidth: "66%", color: "accent", dividerTopic: "true" });
  const line = retainDividerStyle(dividerNode(dividerRecipes[0], false), before);
  expect(line.props?.dividerAlign).toBe("end");
  expect(line.props?.dividerGap).toBeUndefined();
  expect(line.props?.dividerImage).toBeUndefined();
});

it("keeps custom spacing at all breakpoints for spacer-to-spacer replacements only", () => {
  const before = { type: "spacer", props: { dividerSpecimen: "true", height: "44px", dividerSpace: "room",
    dividerSpaceTablet: "22px", dividerSpaceMobile: "12px", marginTop: "1rem" } };
  const recipe = dividerNode(dividerRecipes.find(item => item.id === "space-tight")!, false);
  expect(retainDividerStyle(recipe, before).props).toEqual(before.props);
  const line = retainDividerStyle(dividerNode(dividerRecipes[0], false), before);
  expect(line.props).toEqual({ dividerKind: "line", dividerStyle: "solid", marginTop: "1rem" });
});

it("retains legacy height and explicit per-device heights when replacing a shape", () => {
  const wave = dividerNode(dividerRecipes.find(item => item.id === "shapes-wave")!, false);
  const arch = dividerNode(dividerRecipes.find(item => item.id === "shapes-arch")!, false);
  expect(retainDividerStyle(arch, { ...wave, props: { ...wave.props, boxHeight: "48px",
    "boxHeight@desktop": "109px", "boxHeight@tablet": "73px", "boxHeight@mobile": "33px" } }).props)
    .toMatchObject({ dividerShape: "arch", boxHeight: "48px",
      "boxHeight@desktop": "109px", "boxHeight@tablet": "73px", "boxHeight@mobile": "33px" });
});
