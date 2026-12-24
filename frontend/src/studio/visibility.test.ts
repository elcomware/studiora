import { expect, test } from "vitest";
import { hiddenOn, hiddenProps } from "./styles";

test("every choice of sizes survives being stored", () => {
  for (const mobile of [true, false]) for (const tablet of [true, false]) for (const desktop of [true, false]) {
    const hide = { mobile, tablet, desktop };
    expect(hiddenOn(hiddenProps(hide))).toEqual(hide);
  }
});

test("a tablet choice reaches desktops until they have their own", () => {
  expect(hiddenOn({ "hidden@tablet": "true" })).toEqual({ mobile: false, tablet: true, desktop: true });
  expect(hiddenProps({ mobile: false, tablet: true, desktop: false })["hidden@desktop"]).toBe("false");
});
