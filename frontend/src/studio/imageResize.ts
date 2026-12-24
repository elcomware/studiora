import type { DNode } from "./doc";
import { inheritedStyle, styleKey, type PreviewDevice } from "./styles";

export type ImageGrip = "e" | "w" | "s" | "se" | "sw";
export type ImageFrame = {
  width: number; height: number;
  /** Width of the parent's content box, for percentages. */
  room: number;
  /** How much of a width change the left edge absorbs: 0 pinned left, 0.5 centred, 1 pinned right. */
  shift: number;
  scale: number;
  /** The authored width in force is a percentage and stays one. */
  percent: boolean;
  /** An authored height is in force, so corners scale it too. */
  fixedHeight: boolean;
};
export type ImageSize = { width?: number; height?: number };
const smallest = 24;

/** The size a drag asks for. Corners keep the proportions shown on screen;
 * a side changes the width and the bottom edge changes the height. */
export function resizeImage(frame: ImageFrame, grip: ImageGrip, dx: number, dy: number): ImageSize {
  if (!(frame.scale > 0) || !(frame.width > 0) || !(frame.height > 0)) return {};
  const left = grip.includes("w");
  // A centred photo grows on both sides, so its edge moves half as fast.
  const follow = left ? frame.shift : 1 - frame.shift;
  const x = grip === "s" || follow < 0.1 ? 0 : dx / frame.scale * (left ? -1 : 1) / follow;
  const y = grip.includes("s") ? dy / frame.scale : 0;
  if (grip === "s") {
    const height = Math.max(smallest, Math.round(frame.height + y));
    return height === Math.round(frame.height) ? {} : { height };
  }
  const aspect = frame.width / frame.height;
  const delta = grip.length === 2 && Math.abs(y * aspect) > Math.abs(x) ? y * aspect : x;
  const width = Math.round(Math.min(Math.max(smallest, frame.width + delta), Math.max(frame.room, frame.width)));
  if (width === Math.round(frame.width)) return {};
  return grip.length === 2 && frame.fixedHeight ? { width, height: Math.max(smallest, Math.round(width / aspect)) } : { width };
}

const firstOf = (node: DNode, device: PreviewDevice, ...keys: string[]) => {
  for (const key of keys) {
    const value = node.props?.[styleKey(key, device)] || inheritedStyle(node, key, device);
    if (value) return value;
  }
  return "";
};
export const authoredWidth = (node: DNode, device: PreviewDevice) => firstOf(node, device, "width", "boxWidth");
export const authoredHeight = (node: DNode, device: PreviewDevice) => firstOf(node, device, "boxHeight");

/** The props one finished drag stores for the screen size being edited. */
export function imageSizeProps(node: DNode, device: PreviewDevice, frame: ImageFrame, size: ImageSize): Record<string, string> {
  const out: Record<string, string> = {};
  if (size.width === undefined && size.height === undefined) return out;
  // An older single width becomes the all-sizes Width, so the photo keeps
  // one Width control and other screen sizes stay as they were.
  for (const [key, value] of Object.entries(node.props ?? {})) {
    if (key !== "width" && !key.startsWith("width@") || !value) continue;
    out[key] = "";
    out[key.replace("width", "boxWidth")] = value;
  }
  // A height alone would let the photo choose its own width.
  const width = size.width ?? (authoredWidth(node, device) ? undefined : Math.round(frame.width));
  if (width !== undefined) {
    out[styleKey("boxWidth", device)] = frame.percent && frame.room > 0
      ? `${Math.min(100, Math.round(width / frame.room * 1000) / 10)}%` : `${width}px`;
  }
  if (size.height !== undefined) {
    out[styleKey("boxHeight", device)] = `${size.height}px`;
    const ratio = firstOf(node, device, "imageRatio");
    if (ratio && ratio !== "natural") out[styleKey("imageRatio", device)] = "natural";
    // A new box shape crops the photo rather than leaving bands beside it.
    if (!firstOf(node, device, "imageFit")) out[styleKey("imageFit", device)] = "cover";
  }
  return out;
}
