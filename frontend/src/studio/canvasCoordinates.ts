/** Project top-window input through the canvas's CSS zoom into its viewport. */
export function frameViewportPoint(
  frame: Pick<DOMRect, "left" | "top" | "width" | "height">,
  viewport: { width: number; height: number },
  point: Pick<MouseEvent, "clientX" | "clientY">,
) {
  if (!frame.width || !frame.height || !viewport.width || !viewport.height) return null;
  const clientX = (point.clientX - frame.left) * viewport.width / frame.width;
  const clientY = (point.clientY - frame.top) * viewport.height / frame.height;
  return clientX >= 0 && clientY >= 0 && clientX < viewport.width && clientY < viewport.height
    ? { clientX, clientY } : null;
}

// Safari and native WebKit suppress in-frame editor handlers in a
// script-disabled sandbox. Chromium browsers do not need the host plane.
export function needsHostCanvasInput(agent: string): boolean {
  return /AppleWebKit\//.test(agent) && (!/(Chrome|Chromium|Edg|OPR)\//.test(agent) || /\b(iPhone|iPad|iPod)\b/.test(agent));
}

type Box = { left: number; top: number; right: number; bottom: number };

/** Where the writing tools go: above the text, below it, or, beside a text
 * taller than the canvas, at the canvas's lower edge. text is in the frame's
 * scaled pixels; the answer is relative to the stage. */
export function toolPlace(text: Box, tools: { width: number; height: number }, frame: Box & { height: number }, stage: Pick<Box, "left" | "top"> & { width: number }) {
  const gap = 8, x = frame.left - stage.left, y = frame.top - stage.top;
  const above = text.top - tools.height - gap, below = text.bottom + gap;
  const top = above >= 0 && above + tools.height <= frame.height ? above
    : below >= 0 && below + tools.height <= frame.height ? below : frame.height - tools.height - gap;
  return {
    left: Math.round(Math.max(4, Math.min(x + text.left, stage.width - tools.width - 4))),
    top: Math.round(y + top),
  };
}
