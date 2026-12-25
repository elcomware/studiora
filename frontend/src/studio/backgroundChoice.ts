import { getNode, setProp, type DNode, type Doc } from "./doc";

// Mirrors design.BackgroundModes: what lies behind a group's content.
export type BackgroundMode = "" | "picture" | "slideshow" | "colours" | "video";
export const backgroundModes: BackgroundMode[] = ["", "picture", "slideshow", "colours", "video"];
/** The slides after backgroundImage. */
export const moreBackgroundImages = ["backgroundImage2", "backgroundImage3", "backgroundImage4", "backgroundImage5", "backgroundImage6"];
export const backgroundChoiceProps = ["backgroundMode", ...moreBackgroundImages, "backgroundSeconds", "backgroundButton"];
const flowColours = ["gradientFrom", "gradientVia", "gradientTo"];

/** The choice in effect; older groups have only a picture or a video. */
export function backgroundMode(node: DNode): BackgroundMode {
  const p = node.props ?? {};
  return (p.backgroundMode as BackgroundMode) || (p.backgroundVideo ? "video" : p.backgroundImage ? "picture" : "");
}

const set = (doc: Doc, path: string, values: Record<string, string>): Doc =>
  Object.entries(values).reduce((next, [key, value]) => setProp(next, path, key, value), doc);

function brightness(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** Changes what lies behind a group. The files and colours of the other
 * choices stay, so going back loses nothing; "" takes them all away. */
export function chooseBackground(doc: Doc, path: string, mode: BackgroundMode): Doc {
  const node = getNode(doc, path);
  if (node?.type !== "group") return doc;
  if (!mode) {
    return set(doc, path, Object.fromEntries(Object.keys(node.props ?? {})
      .filter((key) => backgroundChoiceProps.includes(key) || ["backgroundImage", "backgroundVideo"].includes(key.split("@")[0]))
      .map((key) => [key, ""])));
  }
  const { gradientFrom: from, gradientVia: via, gradientTo: to } = node.props ?? {};
  const tint = !!from && from === to; // one colour laid over a picture or video
  let next = setProp(doc, path, "backgroundMode", mode);
  if (mode === "colours") {
    // Start from the site's deepest colours, which stay calm behind words.
    const deep = [...(doc.tokens.colors ?? [])].sort((a, b) => brightness(a.value) - brightness(b.value)).map((colour) => colour.slug);
    const second = deep.find((slug) => slug !== from);
    if (!(from && to)) {
      if (deep.length) next = set(next, path, Object.fromEntries(flowColours.map((key, at) => [key, deep[Math.min(at, deep.length - 1)]])));
    } else if (tint && !via && second) next = setProp(next, path, "gradientVia", second);
  } else if (tint && via && node.props?.backgroundMode === "colours") next = setProp(next, path, "gradientVia", "");
  return next;
}

/** Changes one setting and keeps the choice it belongs to. */
export function setBackground(doc: Doc, path: string, values: Record<string, string>): Doc {
  const node = getNode(doc, path);
  return node?.type === "group" ? set(doc, path, { ...values, backgroundMode: backgroundMode(node) }) : doc;
}

/** Puts a slide at a place; an emptied one closes the gap it leaves. */
export function setBackgroundSlide(doc: Doc, path: string, index: number, value: string): Doc {
  const slides = moreBackgroundImages.map((key) => getNode(doc, path)?.props?.[key] ?? "");
  slides[index] = value;
  const kept = slides.filter(Boolean);
  return setBackground(doc, path, Object.fromEntries(moreBackgroundImages.map((key, at) => [key, kept[at] ?? ""])));
}
