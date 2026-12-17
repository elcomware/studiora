import { alternateLanguage, formatPath, getNode, parsePath, primaryLanguage, updateNode, type DNode, type Doc } from "./doc";
import { planListSort } from "./listSortPlan";

export function listSortLanguage(doc: Doc, listPath: string): string {
  const scope = parsePath(listPath);
  const page = scope?.scope === "page" ? doc.pages?.find(entry => entry.id === scope.id) : undefined;
  return (page && alternateLanguage(doc, page)) || primaryLanguage(doc);
}

export function applyListSort(doc: Doc, listPath: string, snapshot: DNode, language: string, item: number) {
  const where = parsePath(listPath);
  if (!where?.indexes.length || formatPath(where) !== listPath || getNode(doc, listPath) !== snapshot ||
      language !== listSortLanguage(doc, listPath) || !Number.isInteger(item) || item < 0 ||
      item >= (snapshot.children?.length ?? 0)) return { ok: false, reason: "stale" } as const;
  const plan = planListSort(snapshot, language);
  if (!plan.ok) return plan;
  const moved = plan.originalAtNewIndex.indexOf(item);
  return {
    ok: true,
    doc: plan.node === snapshot ? doc : updateNode(doc, listPath, () => plan.node),
    path: formatPath({ ...where, indexes: [...where.indexes, moved] }),
  } as const;
}
