// A native window close can reach the WebView before already queued
// keystrokes. Never treat a saved prefix as the end of a focused edit.
export const nativeInputQuietMs = 220;
const maxSettleMs = 1_800;

export async function settleNativeInput(lastEdit: () => number): Promise<boolean> {
  const start = performance.now();
  const deadline = start + maxSettleMs;
  for (;;) {
    const now = performance.now();
    const quietAt = Math.max(start, lastEdit()) + nativeInputQuietMs;
    if (now >= quietAt && quietAt <= deadline) return true;
    if (now >= deadline) return false;
    await new Promise<void>(resolve => setTimeout(resolve, Math.min(quietAt, deadline) - now));
  }
}
