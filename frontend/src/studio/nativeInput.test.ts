import { afterEach, describe, expect, it, vi } from "vitest";
import { settleNativeInput } from "./nativeInput";

afterEach(() => { vi.useRealTimers(); });

describe("native close input settlement", () => {
  it("does not allow a saved prefix to close before the queued suffix", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    let lastEdit = -Infinity;
    let answer: boolean | undefined;
    const waiting = settleNativeInput(() => lastEdit).then(result => { answer = result; });
    await vi.advanceTimersByTimeAsync(140);
    expect(answer).toBeUndefined();
    lastEdit = performance.now();
    await vi.advanceTimersByTimeAsync(110);
    expect(answer).toBeUndefined();
    lastEdit = performance.now();
    await vi.advanceTimersByTimeAsync(219);
    expect(answer).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    await waiting;
    expect(answer).toBe(true);
  });

  it("declines this close rather than abandoning continuous typing", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    let lastEdit = performance.now();
    const waiting = settleNativeInput(() => lastEdit);
    for (let i = 0; i < 18; i++) {
      await vi.advanceTimersByTimeAsync(100);
      lastEdit = performance.now();
    }
    await expect(waiting).resolves.toBe(false);
  });
});
