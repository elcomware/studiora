import { expect, it } from "vitest";
import glyphs from "../../../internal/domain/design/icons.json";
import { dividerFamilies, dividerNode, dividerRecipes, retainDividerStyle } from "./dividerCatalog";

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

it("retains shared author styling without leaking incompatible center content", () => {
  const line = dividerNode(dividerRecipes[0], false);
  const replaced = retainDividerStyle(line, {type:"separator",props:{dividerKind:"text",dividerText:"A chapter",boxWidth:"40%",color:"ink",margin:"0.75rem",anchor:"chapter"}});
  expect(replaced.props).toMatchObject({boxWidth:"40%", color:"ink", margin:"0.75rem",anchor:"chapter",dividerKind:"line"});
  expect(replaced.props?.dividerText).toBeUndefined();
});
