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
