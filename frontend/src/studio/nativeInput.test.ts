import { afterEach, describe, expect, it, vi } from "vitest";
import { nativeCloseSettleMs, settleNativeInput } from "./nativeInput";

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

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

  it("lets a window close wait for text a busy computer is still working through", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    let lastEdit = performance.now();
    const waiting = settleNativeInput(() => lastEdit, nativeCloseSettleMs);
    for (let i = 0; i < 30; i++) {
      await vi.advanceTimersByTimeAsync(100);
      lastEdit = performance.now();
    }
    await vi.advanceTimersByTimeAsync(220);
    await expect(waiting).resolves.toBe(true);
  });

  it("still declines a window close while the writing never stops", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    let lastEdit = performance.now();
    const waiting = settleNativeInput(() => lastEdit, nativeCloseSettleMs);
    for (let i = 0; i < 60; i++) {
      await vi.advanceTimersByTimeAsync(100);
      lastEdit = performance.now();
    }
    await expect(waiting).resolves.toBe(false);
  });

  it("does not count the time the page was busy as quiet", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    let lastEdit = performance.now();
    let answer: boolean | undefined;
    const waiting = settleNativeInput(() => lastEdit, nativeCloseSettleMs).then(result => { answer = result; });
    // Saving and drawing hold the page for 500 ms with a keystroke behind them.
    const real = performance.now.bind(performance);
    let held = 0;
    vi.spyOn(performance, "now").mockImplementation(() => real() + held);
    held = 500;
    await vi.advanceTimersByTimeAsync(40);
    expect(answer).toBeUndefined();
    lastEdit = performance.now();
    await vi.advanceTimersByTimeAsync(219);
    expect(answer).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    await waiting;
    expect(answer).toBe(true);
  });

  it("lets a computer that is always late close once nothing was typed for a second", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    const real = performance.now.bind(performance);
    let held = 0;
    vi.spyOn(performance, "now").mockImplementation(() => real() + held);
    const waiting = settleNativeInput(() => -Infinity);
    for (let i = 0; i < 20; i++) {
      held += 100;
      await vi.advanceTimersByTimeAsync(40);
    }
    await expect(waiting).resolves.toBe(true);
  });

  it("does not believe a quiet page while the window around it is stuck", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    let lastEdit = performance.now();
    let answer: boolean | undefined;
    let slow = 300;
    const reach = vi.fn(() => new Promise<void>(resolve => { setTimeout(resolve, slow); slow = 5; }));
    const waiting = settleNativeInput(() => lastEdit, nativeCloseSettleMs, reach).then(result => { answer = result; });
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
    const waiting = settleNativeInput(() => -Infinity, nativeCloseSettleMs, () => new Promise(() => undefined));
    await vi.advanceTimersByTimeAsync(nativeCloseSettleMs);
    await expect(waiting).resolves.toBe(true);
  });
});
