import { describe, expect, test } from "vitest";
import { latestWork } from "./canvasWork";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

describe("latest canvas render", () => {
  test("coalesces pending drafts, never paints a stale result, and allows the latest result through", async () => {
    const old = deferred<string>(), latest = deferred<string>();
    const started: string[] = [];
    const painted: string[] = [];
    const failed: unknown[] = [];
    const worker = latestWork<string, string>((draft) => {
      started.push(draft);
      return draft === "first" ? old.promise : latest.promise;
    }, (result) => painted.push(result), (error) => failed.push(error));
    worker.submit("first");
    worker.submit("superseded");
    worker.submit("final");
    expect(started).toEqual(["first"]);
    old.resolve("stale");
    await old.promise;
    expect(started).toEqual(["first", "final"]);
    expect(painted).toEqual([]);
    latest.resolve("fresh");
    await latest.promise;
    expect(painted).toEqual(["fresh"]);
    expect(failed).toEqual([]);
  });

  test("closing a canvas aborts its request and does not apply its result", async () => {
    const asyncRender = deferred<string>();
    const committed: string[] = [];
    let signal: AbortSignal | undefined;
    const worker = latestWork<string, string>((_draft, s) => {
      signal = s;
      return asyncRender.promise;
    }, (output) => committed.push(output), () => undefined);
    worker.submit("old project");
    worker.close();
    expect(signal?.aborted).toBe(true);
    asyncRender.resolve("late");
    await asyncRender.promise;
    expect(committed).toEqual([]);
  });
});
