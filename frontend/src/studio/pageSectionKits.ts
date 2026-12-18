import type { Doc, Page } from "./doc";
import { makeSection } from "./sectionCatalog";
import type { SectionCategory, SectionFrame } from "./sectionModel";

export const pageSectionKits = {
  home: [["hero", "center"], ["features", "stack"], ["cards", "panel"], ["cta", "band"]],
  about: [["hero", "compact"], ["image-text", "editorial"], ["team", "panel"], ["cta", "band"]],
  services: [["hero", "center"], ["features", "panel"], ["steps", "stack"], ["faq", "editorial"], ["cta", "band"]],
  contact: [["hero", "compact"], ["contact", "panel"], ["faq", "stack"]],
  landing: [["hero", "center"], ["features", "panel"], ["testimonials", "editorial"], ["cta", "band"]],
  article: [["hero", "compact"], ["image-text", "editorial"], ["blog", "stack"]],
  event: [["hero", "center"], ["events", "panel"], ["steps", "editorial"], ["contact", "stack"]],
} as const satisfies Record<string, readonly (readonly [SectionCategory, SectionFrame])[]>;

export type PageSectionKit = keyof typeof pageSectionKits;

export function planPageSectionKit(doc: Doc, pageId: string, kit: string, checked: readonly string[]): Doc | null {
  const pages = doc.pages;
  const page = pages?.find(item => item.id === pageId);
  if (!pages || !page || !Object.prototype.hasOwnProperty.call(pageSectionKits, kit) || !checked.length) return null;
  const allowed = pageSectionKits[kit as PageSectionKit];
  const chosen = new Set(checked);
  if (chosen.size !== checked.length || checked.some(id => !allowed.some(([category]) => category === id))) return null;
  const sections = allowed.filter(([category]) => chosen.has(category)).map(([category, frame]) =>
    makeSection(doc, pageId, category, frame, "multiple", category === "hero" && kit === "article" ? "text" : "standard"),
  );
  return { ...doc, pages: pages.map(item => item === page ? { ...page, nodes: [...(page.nodes ?? []), ...sections] } : item) };
}

export function applyPageSectionKit(doc: Doc, page: Page, kit: string, checked: readonly string[]): Doc | null {
  return doc.pages?.find(item => item.id === page.id) === page ? planPageSectionKit(doc, page.id, kit, checked) : null;
}
