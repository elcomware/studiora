import { duplicate, getNode, insert, move, remove, setProp, spec, type Doc, type DNode } from "./doc";

type SlideEdit = "add" | "text" | "duplicate" | "up" | "down" | "remove";

export function slideSummaries(owner: DNode): string[] {
  const caption = (nodes: DNode[]): string => {
    for (const node of nodes) {
      const value = node.props?.text?.trim() || node.props?.alt?.trim();
      if (value) return value;
      if (node.type !== "slideshow") {
        const nested = caption(node.children ?? []);
        if (nested) return nested;
      }
    }
    return "";
  };
  return (owner.children ?? []).map(slide => caption(slide.children ?? []));
}

/** The slides, not their frame, give a slideshow its height. Set them together. */
export function setSlideshowHeight(doc: Doc, show: string, key: string, value: string): Doc {
  let next = setProp(doc, show, key, value);
  for (let index = 0; index < (getNode(doc, show)?.children?.length ?? 0); index++) next = setProp(next, `${show}/${index}`, key, value);
  return next;
}

const slideFrame = /^(?:minHeight|textAlign|padding(?:Top|Right|Bottom|Left|X|Y)?)(?:@|$)/;

export function editSlide(doc: Doc, show: string, snapshot: DNode, index: number, action: SlideEdit) {
  const owner = getNode(doc, show);
  if (owner !== snapshot || owner.type !== "slideshow") return null;
  const count = owner.children?.length ?? 0;
  const valid = Number.isInteger(index) && index >= 0 && index < count;
  if (action === "add") {
    // A new slide is as tall as its neighbour, so the slideshow keeps its
    // height, and its words start where the neighbour's do.
    const look = Object.entries(owner.children?.[valid ? index : 0]?.props ?? {}).filter(([key]) => slideFrame.test(key));
    const props = Object.fromEntries(look);
    if (!look.some(([key]) => key.startsWith("minHeight"))) props.minHeight = "50vh";
    return insert(doc, show, { type: "slide", props }, valid ? index + 1 : undefined);
  }
  const path = show + "/" + index;
  if (!valid || getNode(doc, path)?.type !== "slide") return null;
  switch (action) {
    case "text": return insert(doc, path, spec("paragraph")!.make(doc));
    case "duplicate": return duplicate(doc, path);
    case "up": return index === 0 ? null : move(doc, path, -1);
    case "down": return index + 1 === count ? null : move(doc, path, 1);
    case "remove": {
      if (count <= 1) return null;
      const next = remove(doc, path);
      return next === doc ? null : { doc: next, path: show + "/" + Math.min(index, count - 2) };
    }
  }
}

/** Takes a slide to another place; the ones between close up. */
export function moveSlide(doc: Doc, show: string, snapshot: DNode, from: number, to: number): Doc | null {
  const owner = getNode(doc, show), count = owner?.children?.length ?? 0;
  if (owner !== snapshot || owner.type !== "slideshow" || from < 0 || to < 0 || from >= count || to >= count) return null;
  let next = doc;
  for (let at = from; at !== to; at += Math.sign(to - from)) next = move(next, `${show}/${at}`, to > at ? 1 : -1).doc;
  return next;
}
