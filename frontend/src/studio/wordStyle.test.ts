import { expect, test } from "vitest";
import { wordAttributes } from "./wordStyle";

const span = (dataset: Record<string, string>) => ({ dataset }) as unknown as HTMLElement;

test("writes the attributes in the order the design file expects", () => {
  expect(wordAttributes(span({ weight: "400", size: "x-large", font: "serif", color: "deep-red" })))
    .toBe(' data-color="deep-red" data-font="serif" data-size="x-large" data-weight="400"');
});

test("drops values that are not tokens or weights", () => {
  expect(wordAttributes(span({ font: 'a"b', weight: "450", other: "x" }))).toBe("");
});
