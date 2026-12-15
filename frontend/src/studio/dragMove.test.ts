import simple from "../../../starters/designs/simple.json?raw";
import { expect, it, vi } from "vitest";
import { createDragMove, dragTargetFraction } from "./dragMove";
import type { Doc } from "./doc";

it("never interprets a drop against a repainted or different view", () => {
  const design: Doc = JSON.parse(simple);
  const event = { clientY: 10, preventDefault: vi.fn(), dataTransfer: { setData: vi.fn() } } as unknown as DragEvent;
  const el = { getBoundingClientRect: () => ({ top: 0, height: 20 }) } as unknown as Element;
  const move = vi.fn(), invalid = vi.fn();
  let current = { design, view: "home/" };
  const drag = createDragMove(() => current, move, invalid);
  drag.begin(event, "page:home/0/0/0", design);
  current = { design, view: "about/" };
  drag.drop(event, "page:home/0/1", el);
  expect(invalid).toHaveBeenCalledOnce();
  expect(move).not.toHaveBeenCalled();

  current = { design, view: "home/" };
  drag.begin(event, "page:home/0/0/0", design);
  current = { design: { ...design }, view: "home/" };
  drag.drop(event, "page:home/0/1", el);
  expect(invalid).toHaveBeenCalledTimes(2);
  expect(move).not.toHaveBeenCalled();
});

it("interprets the sides of a horizontal row logically, including RTL", () => {
  const box = { top: 10, height: 100, left: 20, width: 100 };
  expect(dragTargetFraction({ clientX: 30, clientY: 90 }, box, true, false)).toBeCloseTo(.1);
  expect(dragTargetFraction({ clientX: 30, clientY: 90 }, box, true, true)).toBeCloseTo(.9);
  expect(dragTargetFraction({ clientX: 30, clientY: 90 }, box, false, false)).toBeCloseTo(.8);
});
