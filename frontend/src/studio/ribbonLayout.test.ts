import { expect, it } from "vitest";
import { layout, type Command } from "./Ribbon";

it("shares small commands evenly over stacks of up to three", () => {
  const small = (n: number) => Array.from({ length: n }, (_, i): Command => ({ id: `s${i}`, label: "", icon: "table", small: true }));
  const large: Command = { id: "l", label: "", icon: "table" };
  const shape = (commands: Command[]) => layout(commands).map(item => Array.isArray(item) ? item.length : "large");
  expect([1, 2, 3, 4, 5, 7, 9].map(n => shape(small(n)))).toEqual([[1], [2], [3], [2, 2], [3, 2], [3, 2, 2], [3, 3, 3]]);
  expect(shape([large, ...small(4), large, ...small(1)])).toEqual(["large", 2, 2, "large", 1]);
  expect(layout([large, ...small(7)]).flat().map(c => c.id)).toEqual(["l", "s0", "s1", "s2", "s3", "s4", "s5", "s6"]);
});
