import { afterEach, describe, expect, it, vi } from "vitest";
import { closeSettleMs, settleNativeInput } from "./nativeInput";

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

  it("waits for a slow burst when the window closes, but not for ever", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    let lastEdit = performance.now();
    let answer: boolean | undefined;
    const waiting = settleNativeInput(() => lastEdit, closeSettleMs).then(result => { answer = result; });
    const type = async (steps: number) => {
      for (let i = 0; i < steps; i++) {
        await vi.advanceTimersByTimeAsync(100);
        lastEdit = performance.now();
      }
    };
    await type(40);
    expect(answer).toBeUndefined();
    await vi.advanceTimersByTimeAsync(220);
    await waiting;
    expect(answer).toBe(true);

    lastEdit = performance.now();
    const endless = settleNativeInput(() => lastEdit, closeSettleMs);
    await type(100);
    await expect(endless).resolves.toBe(false);
  });

  it("does not take a held-up page for a finished author", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    const clock = performance.now.bind(performance);
    let heldUp = 0;
    const now = vi.spyOn(performance, "now").mockImplementation(() => clock() + heldUp);
    try {
      let answer: boolean | undefined;
      const lastEdit = performance.now();
      const waiting = settleNativeInput(() => lastEdit, closeSettleMs).then(result => { answer = result; });
      await vi.advanceTimersByTimeAsync(30);
      heldUp = 400;
      await vi.advanceTimersByTimeAsync(150);
      expect(answer).toBeUndefined();
      await vi.advanceTimersByTimeAsync(120);
      await waiting;
      expect(answer).toBe(true);
    } finally {
      now.mockRestore();
    }
  });

  it("does not believe a quiet page while the window around it is stuck", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    let lastEdit = performance.now();
    let answer: boolean | undefined;
    let slow = 300;
    const reach = vi.fn(() => new Promise<void>(resolve => { setTimeout(resolve, slow); slow = 5; }));
    const waiting = settleNativeInput(() => lastEdit, closeSettleMs, reach).then(result => { answer = result; });
    await vi.advanceTimersByTimeAsync(220 + 300);
    expect(answer).toBeUndefined();
    lastEdit = performance.now();
    await vi.advanceTimersByTimeAsync(220);
    expect(answer).toBeUndefined();
    await vi.advanceTimersByTimeAsync(5);
    await waiting;
    expect(answer).toBe(true);
    expect(reach).toHaveBeenCalledTimes(2);
  });

  it("still answers when the window cannot be reached", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    const waiting = settleNativeInput(() => -Infinity, closeSettleMs, () => new Promise(() => undefined));
    await vi.advanceTimersByTimeAsync(closeSettleMs);
    await expect(waiting).resolves.toBe(true);
  });
});
