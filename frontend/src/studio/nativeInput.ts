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

// The window around the page hands over the keystrokes one by one, and it can
// be held up while the page is not. Pass reachWindow, a cheap call to the
// window, to believe a quiet page only once the window answers promptly.
export async function settleNativeInput(
  lastEdit: () => number, maxMs = maxSettleMs, reachWindow?: () => Promise<unknown>,
): Promise<boolean> {
  const start = performance.now();
  const deadline = start + maxMs;
  let steadySince = start;
  let answeredFor: number | null = null;
  for (;;) {
    const now = performance.now();
    const edited = Math.max(steadySince, lastEdit());
    const quietAt = edited + nativeInputQuietMs;
    const quiet = now >= quietAt && quietAt <= deadline;
    if (quiet && (!reachWindow || answeredFor === edited)) return true;
    if (now >= deadline) return Math.max(start, lastEdit()) + nativeInputQuietMs <= deadline;
    const wait = quiet ? 0 : Math.min(quietAt - now, deadline - now, lookMs);
    if (quiet && reachWindow) {
      const giveUp = new Promise<void>(resolve => setTimeout(resolve, deadline - now));
      await Promise.race([reachWindow().catch(() => undefined), giveUp]);
      answeredFor = edited;
    } else {
      await new Promise<void>(resolve => setTimeout(resolve, wait));
    }
    if (performance.now() - now - wait > heldUpMs) steadySince = performance.now();
  }
}
