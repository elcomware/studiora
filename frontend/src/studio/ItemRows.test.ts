import { expect, test } from "vitest";
import { dropPlace } from "./ItemRows";

const row = 30, gap = 4;
const stack = (...heights: number[]) => {
  let top = 0;
  return heights.map((height) => {
    const box = { top, bottom: top + height };
    top += height + gap;
    return box;
  });
};

test("an open row passes its neighbours after the same short drag as a closed one", () => {
  for (const height of [30, 230]) {
    const boxes = stack(30, 30, height, 30, 30);
    expect([-15, -20, -50, -60].map((shift) => dropPlace(boxes, 2, shift, row))).toEqual([2, 1, 1, 0]);
    expect([0, 15, 20, 50, 60].map((shift) => dropPlace(boxes, 2, shift, row))).toEqual([2, 2, 3, 3, 4]);
  }
});

test("a closed row passes an open one as soon as it is over its edge", () => {
  const boxes = stack(30, 230, 30);
  expect(dropPlace(boxes, 2, -20, row)).toBe(1);
  expect(dropPlace(boxes, 0, 20, row)).toBe(1);
  expect(dropPlace(boxes, 2, -400, row)).toBe(0);
});
