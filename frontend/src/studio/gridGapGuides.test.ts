import { expect, it } from "vitest";
import { gridGapBands } from "./gridGapGuides";

it("measures actual unequal tracks and reverses the column axis in RTL", () => {
  const box = { left: 10, top: 20, width: 191, height: 105 };
  expect(gridGapBands(box, [35, 60], [65, 105], 10, 21, "ltr", "both")).toEqual([
    { axis: "row", left: 10, top: 55, width: 191, height: 10 },
    { axis: "column", left: 75, top: 20, width: 21, height: 105 },
  ]);
  expect(gridGapBands(box, [35, 60], [65, 105], 10, 21, "rtl", "column")).toEqual([
    { axis: "column", left: 115, top: 20, width: 21, height: 105 },
  ]);
});

it("does not draw a gap for one track or a zero-width gutter", () => {
  const box = { left: 0, top: 0, width: 191, height: 105 };
  expect(gridGapBands(box, [35, 70], [191], 0, 21, "ltr", "both")).toEqual([]);
});
