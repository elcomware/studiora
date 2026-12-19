export type BoxGrip = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
export type BoxFrame = {
  width: number; height: number; minWidth: number; maxWidth: number; minHeight: number; maxHeight: number;
  marginLeft: number; marginRight?: number; marginTop: number; minMarginTop?: number;
  scale: number; pinLeft: boolean; pinTop: boolean; rtl?: boolean;
};
export type BoxResize = Partial<Record<"boxWidth" | "boxHeight" | "marginLeft" | "marginRight" | "marginTop", string>>;
export function resizeBox(f: BoxFrame, grip: BoxGrip, dx: number, dy: number): BoxResize {
  const left = grip.includes("w"), top = grip.includes("n");
  const leadingX = f.rtl ? grip.includes("e") : left;
  if ((!f.pinLeft && leadingX) || (!f.pinTop && top) || !(f.scale > 0)) return {};
  const out: BoxResize = {};
  const axis = (current: number, delta: number, min: number, max: number, leading: boolean, margin: number,
    key: "boxWidth" | "boxHeight", spacing: "marginLeft" | "marginRight" | "marginTop", marginFloor = 0) => {
    if (!Number.isFinite(delta) || !delta) return;
    if (leading) max = Math.min(max, current + Math.max(0, margin - marginFloor));
    // Content that already exceeds an authored bound should not jump in
    // the other direction the first time the pointer moves.
    const limit = Math.round(Math.max(Math.min(min, current), Math.min(Math.max(max, current), current + delta)));
    if (limit === Math.round(current)) return;
    out[key] = `${limit}px`;
    if (leading) out[spacing] = `${Math.round(margin + current - limit)}px`;
  };
  if (left || grip.includes("e")) axis(f.width, dx / f.scale * (left ? -1 : 1), f.minWidth, f.maxWidth, leadingX, f.rtl ? f.marginRight ?? 0 : f.marginLeft, "boxWidth", f.rtl ? "marginRight" : "marginLeft");
  if (top || grip.includes("s")) axis(f.height, dy / f.scale * (top ? -1 : 1), f.minHeight, f.maxHeight, top, f.marginTop, "boxHeight", "marginTop", f.minMarginTop);
  return out;
}
