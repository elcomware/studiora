// A native window close can reach the WebView before already queued
// keystrokes. Never treat a saved prefix as the end of a focused edit.
export const nativeInputQuietMs = 220;
const maxSettleMs = 1_800;
// On a busy computer a fast burst can take seconds to arrive. Closing the
// window waits for it, so that nobody has to close Studio twice.
export const closeSettleMs = 10_000;
// A pause in which the page itself was held up says nothing about the
// author: keystrokes may still be queued behind it. Look often, and start
// the quiet time again after a look that came late.
const lookMs = 40;
const heldUpMs = 40;

export async function settleNativeInput(lastEdit: () => number, maxMs = maxSettleMs): Promise<boolean> {
  const start = performance.now();
  const deadline = start + maxMs;
  let steadySince = start;
  for (;;) {
    const now = performance.now();
    const quietAt = Math.max(steadySince, lastEdit()) + nativeInputQuietMs;
    if (now >= quietAt && quietAt <= deadline) return true;
    if (now >= deadline) return Math.max(start, lastEdit()) + nativeInputQuietMs <= deadline;
    const wait = Math.min(quietAt - now, deadline - now, lookMs);
    await new Promise<void>(resolve => setTimeout(resolve, wait));
    if (performance.now() - now - wait > heldUpMs) steadySince = performance.now();
  }
}
