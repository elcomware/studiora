import { describe, expect, it, vi } from "vitest";
import type { SaveState } from "./useAutosave";
import { giveShutdownSaveOpportunity } from "./shutdownSave";

const fakeSave = (initial: SaveState, onSleep: (elapsed: number) => SaveState = () => initial) => {
  let elapsed = 0, state = initial, failureSerial = 0;
  const request = vi.fn();
  return {
    clock: {
      now: () => elapsed,
      sleep: async (ms: number) => { elapsed += ms; state = onSleep(elapsed); },
    },
    read: () => ({ state, failureSerial }),
    request, elapsed: () => elapsed, fail: () => { failureSerial++; },
  };
};

describe("native shutdown's first chance to save", () => {
  it("flushes a new dirty draft once and stops when that save is acknowledged", async () => {
    const save = fakeSave("dirty", elapsed => elapsed < 90 ? "saving" : "saved");
    await giveShutdownSaveOpportunity(save.read, save.request, false, save.clock);
    expect(save.request).toHaveBeenCalledTimes(1);
    expect(save.elapsed()).toBeLessThan(200);
  });

  it("never restarts the write during a superseded close or while one is already running", async () => {
    const prompting = fakeSave("dirty");
    await giveShutdownSaveOpportunity(prompting.read, prompting.request, true, prompting.clock);
    expect(prompting.request).not.toHaveBeenCalled();
    expect(prompting.elapsed()).toBe(0);
    const active = fakeSave("saving", () => "saved");
    await giveShutdownSaveOpportunity(active.read, active.request, false, active.clock);
    expect(active.request).not.toHaveBeenCalled();
    expect(active.read().state).toBe("saved");
  });

  it.each(["saved", "invalid", "conflict", "recovered", "error"] as const)(
    "does not try a primary write when the draft is %s", async (state) => {
      const save = fakeSave(state);
      await giveShutdownSaveOpportunity(save.read, save.request, false, save.clock);
      expect(save.request).not.toHaveBeenCalled();
      expect(save.elapsed()).toBe(0);
    },
  );

  it("hands off promptly to the private copy on definite failure or a bounded wait", async () => {
    const failed = fakeSave("dirty", () => { failed.fail(); return "dirty"; });
    await giveShutdownSaveOpportunity(failed.read, failed.request, false, failed.clock);
    expect(failed.request).toHaveBeenCalledTimes(1);
    expect(failed.elapsed()).toBeLessThan(100);
    const stalled = fakeSave("saving");
    await giveShutdownSaveOpportunity(stalled.read, stalled.request, false, stalled.clock);
    expect(stalled.request).not.toHaveBeenCalled();
    expect(stalled.elapsed()).toBeGreaterThanOrEqual(200);
    expect(stalled.elapsed()).toBeLessThanOrEqual(500);
  });
});
