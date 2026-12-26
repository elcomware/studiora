import { Events } from "@wailsio/runtime";
import { Desktop } from "./api";

export type CloseOrigin = "native" | "shutdown";

// The request that still waits for an answer. It outlives the screen that took
// it, so the next one can answer if that screen fails.
let open: { token: number; origin: CloseOrigin } | undefined;

/** Answers the desktop's requests to close the window or to shut down.
 * mayLeave resolves true once nothing would be lost. */
export function onNativeClose(mayLeave: (origin: CloseOrigin) => Promise<boolean>, onError: (cause: unknown) => void) {
  const answer = async (token: number, origin: CloseOrigin) => {
    open = { token, origin };
    let leave = false;
    try { leave = await mayLeave(origin); } catch (cause) { onError(cause); }
    try { await Desktop.CompleteNativeClose(token, leave); } catch (cause) { onError(cause); }
    if (open?.token === token) open = undefined;
  };
  const take = (token: unknown, origin: CloseOrigin) => {
    if (typeof token !== "number" || !Number.isSafeInteger(token) || token < 1) return;
    // Without this the desktop takes the page for dead and closes it.
    void Events.Emit("studiora:close-heard", token).catch(() => undefined);
    if (open?.token !== token) void answer(token, origin);
  };
  if (open) void answer(open.token, open.origin);
  const stop = [
    Events.On("studiora:close-request", (event) => take(event.data, "native")),
    Events.On("studiora:shutdown-request", (event) => take(event.data, "shutdown")),
  ];
  return () => stop.forEach((off) => off());
}
