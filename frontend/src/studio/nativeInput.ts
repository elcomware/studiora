// A native window close can reach the WebView before already queued
// keystrokes. Never treat a saved prefix as the end of a focused edit.
export const nativeInputQuietMs = 220;
const maxSettleMs = 1_800;
// The person asked to close the window, so what still arrives is mostly text
// typed before that. A busy computer can need seconds to work through it, and
// refusing then leaves the window open although everything is saved.
export const nativeCloseSettleMs = 6_000;
const tickMs = 40;
const longQuietMs = 1_000;

// Quiet counts only while the page keeps up. When a check comes late, the page
// was busy and keystrokes can still be waiting behind that work, so the quiet
// time starts again. The same goes for the window around the page, which hands
// over the keystrokes one by one: reachWindow must answer at once before a
// quiet page is believed. On a computer that is always late, a full second
// without an edit is enough at the deadline.
export async function settleNativeInput(
  lastEdit: () => number, maxMs = maxSettleMs, reachWindow?: () => Promise<unknown>,
): Promise<boolean> {
  const start = performance.now();
  const deadline = start + maxMs;
  let quietFrom = start;
  let reached = !reachWindow;
  for (let now = start; ;) {
    if (lastEdit() > quietFrom) { quietFrom = lastEdit(); reached = !reachWindow; }
    const quietAt = quietFrom + nativeInputQuietMs;
    const quiet = now >= quietAt && quietAt <= deadline;
    if (quiet && reached) return true;
    if (now >= deadline) return now - Math.max(start, lastEdit()) >= longQuietMs;
    const due = quiet ? now : Math.min(now + tickMs, quietAt, deadline);
    if (quiet && reachWindow) {
      const left = deadline - now;
      await Promise.race([reachWindow().catch(() => undefined), new Promise(resolve => setTimeout(resolve, left))]);
      reached = true;
    } else {
      await new Promise<void>(resolve => setTimeout(resolve, due - now));
    }
    now = performance.now();
    if (now - due > tickMs) { quietFrom = now; reached = !reachWindow; }
  }
}
