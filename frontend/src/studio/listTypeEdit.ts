import { formatPath, getNode, parsePath, updateNode, type DNode, type Doc } from "./doc";
import { planListTypeChange, type ListTypeRange, type ListTypeRefusal } from "./listTypePlan";

export type ListTypeEdit =
  | { ok: true; doc: Doc; path: string }
  | { ok: false; reason: ListTypeRefusal | "stale" };

const stale = { ok: false, reason: "stale" } as const;

function spliceList(siblings: DNode[], index: number, sections: DNode[]): DNode[] {
  return [...siblings.slice(0, index), ...sections, ...siblings.slice(index + 1)];
}

function replaceRoot<T extends { id: string; nodes: DNode[] | null }>(
  owners: T[] | null, id: string, index: number, snapshot: DNode, sections: DNode[],
): T[] | null {
  if (!owners) return null;
  const ownerIndex = owners.findIndex(owner => owner.id === id);
  const owner = owners[ownerIndex];
  const siblings = owner?.nodes;
  if (!siblings || siblings[index] !== snapshot) return null;
  const changed = owners.slice();
  changed[ownerIndex] = { ...owner, nodes: spliceList(siblings, index, sections) };
  return changed;
}

// Apply against the current immutable document using the parent list reference
// captured when the tool opened. New edits to that list or a moved path are
// stale; a disjoint edit can stay. The caller commits the returned Doc once.
export function applyListTypeChange(doc: Doc, listPath: string, snapshot: DNode, range: ListTypeRange): ListTypeEdit {
  const where = parsePath(listPath);
  if (!where?.indexes.length || formatPath(where) !== listPath || getNode(doc, listPath) !== snapshot) return stale;
  const plan = planListTypeChange(snapshot, range);
  if (!plan.ok) return plan;

  const parentIndexes = where.indexes.slice(0, -1);
  const listIndex = where.indexes[where.indexes.length - 1];
  let next: Doc;
  if (parentIndexes.length) {
    const parentPath = formatPath({ ...where, indexes: parentIndexes });
    const parent = getNode(doc, parentPath);
    const siblings = parent?.children;
    if (!siblings || siblings[listIndex] !== snapshot) return stale;
    next = updateNode(doc, parentPath, owner => ({ ...owner, children: spliceList(siblings, listIndex, plan.sections) }));
  } else {
    switch (where.scope) {
      case "page": {
        const pages = replaceRoot(doc.pages, where.id, listIndex, snapshot, plan.sections);
        if (!pages) return stale;
        next = { ...doc, pages };
        break;
      }
      case "part": {
        const parts = replaceRoot(doc.parts, where.id, listIndex, snapshot, plan.sections);
        if (!parts) return stale;
        next = { ...doc, parts };
        break;
      }
      case "template": {
        const templates = replaceRoot(doc.templates, where.id, listIndex, snapshot, plan.sections);
        if (!templates) return stale;
        next = { ...doc, templates };
        break;
      }
    }
  }
  const [sectionIndex, itemIndex] = plan.selection;
  return { ok: true, doc: next, path: formatPath({ ...where, indexes: [...parentIndexes, listIndex + sectionIndex, itemIndex] }) };
}
