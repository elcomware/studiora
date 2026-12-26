import type { DesignPack, PageKitPiece } from "./designPack";
import { isFrenchPage } from "./designPack";
import type { DNode, Doc, Page } from "./doc";
import { makeSection } from "./sectionCatalog";

const isOwn = (piece: PageKitPiece): piece is Extract<PageKitPiece, { make: unknown }> => "make" in piece;

export function planPageSectionKit(designs: DesignPack, doc: Doc, pageId: string, kit: string, checked: readonly string[]): Doc | null {
  const pages = doc.pages;
  const page = pages?.find(item => item.id === pageId);
  const allowed = designs.kits.find(item => item.id === kit)?.pieces;
  if (!pages || !page || !allowed || !checked.length) return null;
  const chosen = new Set(checked);
  if (chosen.size !== checked.length || checked.some(id => !allowed.some(piece => piece.id === id))) return null;
  const sections = allowed.filter(piece => chosen.has(piece.id)).map((piece): DNode => isOwn(piece)
    ? piece.make(isFrenchPage(doc, pageId))
    : makeSection(doc, pageId, piece.id, piece.frame, "multiple", piece.composition, undefined, undefined, false, designs.sections));
  return { ...doc, pages: pages.map(item => item === page ? { ...page, nodes: [...(page.nodes ?? []), ...sections] } : item) };
}

export function applyPageSectionKit(designs: DesignPack, doc: Doc, page: Page, kit: string, checked: readonly string[]): Doc | null {
  return doc.pages?.find(item => item.id === page.id) === page ? planPageSectionKit(designs, doc, page.id, kit, checked) : null;
}
