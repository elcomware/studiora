import { writeGallery, type GalleryDraft } from "./galleryModel";
import { formatPath, getNode, insert, parsePath, remove, setProp, updateNode, type DNode, type Doc } from "./doc";

export const sectionCategories = ["hero", "image-text", "features", "cards", "gallery", "testimonials", "pricing", "team", "logos", "steps", "faq", "contact", "cta", "blog", "events", "footer"] as const;
export const sectionFrames = ["stack", "center", "left", "right", "panel", "band", "compact", "editorial"] as const;
export type SectionCategory = typeof sectionCategories[number];
export type SectionFrame = typeof sectionFrames[number];
export type FAQMode = "single" | "multiple";
export const heroCompositions = ["standard", "text", "form", "slider"] as const;
export type HeroComposition = typeof heroCompositions[number];

export function sectionSelection(doc: Doc, path: string) {
  const where = parsePath(path);
  if (!where || where.scope !== "page") return;
  for (let length = where.indexes.length; length > 0; length--) {
    const anchor = formatPath({ ...where, indexes: where.indexes.slice(0, length) });
    const node = getNode(doc, anchor);
    const category = sectionCategories.find(key => key === node?.props?.sectionCategory);
    const frame = sectionFrames.find(key => key === node?.props?.sectionFrame);
    if (node?.type === "group" && category && frame) return { anchor, node, category, frame };
  }
}

export type HeroBodyEdit = (doc: Doc, current: DNode) => DNode | null;

export function applySectionFrame(doc: Doc, anchor: string, original: DNode, frame: SectionFrame, faqMode?: FAQMode, pricingData?: string, gallery?: GalleryDraft, heroBody?: HeroBodyEdit) {
  // Autosave advances revision but preserves node reference. If anything
  // relocated/replaced this path while the dialog was open, do not guess.
  if (getNode(doc, anchor) !== original) return null;
  let arranged = original.props?.sectionFrame === frame ? doc : setProp(doc, anchor, "sectionFrame", frame);
  if (faqMode && original.props?.sectionCategory === "faq" && original.props.faqMode !== faqMode) {
    arranged = setProp(arranged, anchor, "faqMode", faqMode);
  }
  if (pricingData && original.props?.sectionCategory === "pricing" && original.props.pricingData &&
    original.props.pricingData !== pricingData) {
    arranged = setProp(arranged, anchor, "pricingData", pricingData);
  }
  if (gallery && original.props?.sectionCategory === "gallery" && original.props?.galleryLayout) {
    const where = parsePath(anchor);
    const current = getNode(arranged, anchor);
    if (!where?.indexes.length || !current) return null;
    const index = where.indexes[where.indexes.length - 1];
    const parent = formatPath({ ...where, indexes: where.indexes.slice(0, -1) });
    return insert(remove(arranged, anchor), parent, writeGallery(current, gallery), index)?.doc ?? null;
  }
  if (heroBody) {
    const current = getNode(arranged, anchor);
    if (!current) return null;
    const next = heroBody(arranged, current);
    return next ? updateNode(arranged, anchor, () => next) : null;
  }
  return arranged;
}

export function insertSection(doc: Doc, pageId: string, node: DNode) {
  if (!doc.pages?.some(page => page.id === pageId)) return null;
  return insert(doc, `page:${pageId}`, node);
}
