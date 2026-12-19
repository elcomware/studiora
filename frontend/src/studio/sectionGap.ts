import { formatPath, insert, parsePath, type Doc, type DNode } from "./doc";

export type SectionGap = { pageId: string; index: number; before: DNode; after: DNode };
export type GapInsertion = Pick<SectionGap, "pageId" | "index"> & {
  valid: (doc: Doc) => boolean;
  plan: (doc: Doc, section: DNode) => { doc: Doc; path: string } | null;
};

function isSection(node?: DNode): node is DNode {
  return node?.type === "group" && node.props?.tag === "section" &&
    !node.props.sectionSlot && node.props.gridCell !== "true";
}

export function sectionGapAfter(doc: Doc, path: string): SectionGap | undefined {
  const p = parsePath(path);
  if (p?.scope !== "page" || p.indexes.length !== 1 || formatPath(p) !== path) return;
  const nodes = doc.pages?.find(page => page.id === p.id)?.nodes;
  const index = p.indexes[0] + 1, before = nodes?.[index - 1], after = nodes?.[index];
  if (isSection(before) && isSection(after)) return { pageId: p.id, index, before, after };
}

export function insertSectionAtGap(doc: Doc, gap: SectionGap, section: DNode) {
  return isSection(section) && gapMatches(doc, gap)
    ? insert(doc, `page:${gap.pageId}`, section, gap.index) : null;
}

function gapMatches(doc: Doc, gap: SectionGap) {
  const current = sectionGapAfter(doc, `page:${gap.pageId}/${gap.index - 1}`);
  return current?.before === gap.before && current.after === gap.after;
}

export function anchoredInsertion(gap: SectionGap): GapInsertion {
  return { pageId: gap.pageId, index: gap.index,
    valid: doc => gapMatches(doc, gap), plan: (doc, section) => insertSectionAtGap(doc, gap, section) };
}
