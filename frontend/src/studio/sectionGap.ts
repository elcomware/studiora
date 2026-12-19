import { formatPath, insert, parsePath, type Doc, type DNode } from "./doc";

export type SectionGap = { pageId: string; index: number; before: DNode; after: DNode };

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
  const current = sectionGapAfter(doc, `page:${gap.pageId}/${gap.index - 1}`);
  return isSection(section) && current && current.before === gap.before && current.after === gap.after
    ? insert(doc, `page:${gap.pageId}`, section, gap.index) : null;
}
