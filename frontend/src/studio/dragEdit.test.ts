import { expect, it } from "vitest";
import { beginDrag, continuesDrag, endDrag } from "./dragEdit";

it("records one undo step for a whole drag and one for every other edit", () => {
  expect([continuesDrag(), continuesDrag()]).toEqual([false, false]);
  beginDrag();
  expect([continuesDrag(), continuesDrag(), continuesDrag()]).toEqual([false, true, true]);
  endDrag();
  expect(continuesDrag()).toBe(false);
  beginDrag();
  expect(continuesDrag()).toBe(false);
  endDrag();
});
