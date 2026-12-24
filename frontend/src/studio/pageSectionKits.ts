import { primaryLanguage, type DNode, type Doc, type Page } from "./doc";
import { makeSection } from "./sectionCatalog";
import type { SectionCategory, SectionFrame } from "./sectionModel";

type PublicationPiece = "publication-overview" | "publication-details" | "publication-downloads";

export const pageSectionKits = {
  home: [["hero", "center"], ["features", "stack"], ["cards", "panel"], ["cta", "band"]],
  about: [["hero", "compact"], ["image-text", "editorial"], ["team", "panel"], ["cta", "band"]],
  services: [["hero", "center"], ["features", "panel"], ["steps", "stack"], ["faq", "editorial"], ["cta", "band"]],
  contact: [["hero", "compact"], ["contact", "panel"], ["faq", "stack"]],
  landing: [["hero", "center"], ["features", "panel"], ["testimonials", "editorial"], ["cta", "band"]],
  article: [["hero", "compact"], ["image-text", "editorial"], ["blog", "stack"]],
  event: [["hero", "center"], ["events", "panel"], ["steps", "editorial"], ["contact", "stack"]],
  publication: [["publication-overview", "stack"], ["publication-details", "panel"], ["publication-downloads", "stack"]],
} as const satisfies Record<string, readonly (readonly [SectionCategory | PublicationPiece, SectionFrame])[]>;

export type PageSectionKit = keyof typeof pageSectionKits;
export type PageSectionKitPiece = SectionCategory | PublicationPiece;

const publicationCopy = {
  en: {
    "publication-overview": ["Publication overview", "Add a short abstract explaining what this publication covers."],
    "publication-details": ["Publication details", "Author or organisation: Add a name", "Publication date: Add the date", "Topic: Add a category"],
    "publication-downloads": ["Downloads"],
  },
  fr: {
    "publication-overview": ["Présentation de la publication", "Ajoutez un bref résumé de la publication."],
    "publication-details": ["Informations sur la publication", "Auteur ou organisme : ajoutez un nom", "Date de publication : ajoutez la date", "Sujet : ajoutez une catégorie"],
    "publication-downloads": ["Téléchargements"],
  },
} as const;

function publicationPiece(doc: Doc, page: Page, piece: PublicationPiece): DNode {
  const locale = (page.language || primaryLanguage(doc)).toLowerCase().split("-")[0] === "fr" ? "fr" : "en";
  const [title, ...copy] = publicationCopy[locale][piece];
  const body: DNode = piece === "publication-downloads" ? { type: "download-list" }
    : piece === "publication-details" ? { type: "list", children: copy.map(text => ({ type: "list-item", props: { text, sectionSample: "true" } })) }
    : { type: "paragraph", props: { text: copy[0], sectionSample: "true" } };
  return {
    type: "group",
    props: { tag: "section", layout: "stack", containerWidth: "content", gap: "0.75rem", padding: "1rem 0" },
    children: [{ type: "heading", props: { text: title, level: "2" } }, body],
  };
}

export function planPageSectionKit(doc: Doc, pageId: string, kit: string, checked: readonly string[]): Doc | null {
  const pages = doc.pages;
  const page = pages?.find(item => item.id === pageId);
  if (!pages || !page || !Object.prototype.hasOwnProperty.call(pageSectionKits, kit) || !checked.length) return null;
  const allowed = pageSectionKits[kit as PageSectionKit];
  const chosen = new Set(checked);
  if (chosen.size !== checked.length || checked.some(id => !allowed.some(([category]) => category === id))) return null;
  const sections = allowed.filter(([category]) => chosen.has(category)).map(([category, frame]) =>
    category === "publication-overview" || category === "publication-details" || category === "publication-downloads"
      ? publicationPiece(doc, page, category)
      : makeSection(doc, pageId, category, frame, "multiple", category === "hero" && kit === "article" ? "text" : "standard"),
  );
  return { ...doc, pages: pages.map(item => item === page ? { ...page, nodes: [...(page.nodes ?? []), ...sections] } : item) };
}

export function applyPageSectionKit(doc: Doc, page: Page, kit: string, checked: readonly string[]): Doc | null {
  return doc.pages?.find(item => item.id === page.id) === page ? planPageSectionKit(doc, page.id, kit, checked) : null;
}
