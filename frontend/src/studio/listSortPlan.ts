import type { DNode } from "./doc";

type ListSortPlan =
  | { ok: true; node: DNode; originalAtNewIndex: number[] }
  | { ok: false; reason: "not-list" | "sample" | "missing-label" };

function labelCollator(language: string): Intl.Collator {
  const options: Intl.CollatorOptions = { sensitivity: "base", numeric: true };
  try {
    if (Intl.Collator.supportedLocalesOf([language]).length) return new Intl.Collator(language, options);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  return new Intl.Collator("en", options);
}

// Direct children only: the native list owns counters; entries own their formatting, anchor and nested list.
export function planListSort(node: DNode, language: string): ListSortPlan {
  const children = node.children ?? [];
  if (node.type !== "list" || children.some(item => item.type !== "list-item")) {
    return { ok: false, reason: "not-list" };
  }
  if (children.some(item => item.props?.sectionSample === "true")) return { ok: false, reason: "sample" };
  const rows = children.map((item, index) => ({ item, index, label: item.props?.text?.trim() ?? "" }));
  if (rows.some(({ item, label }) => !label && item.props?.rich?.trim())) {
    return { ok: false, reason: "missing-label" };
  }
  const collation = labelCollator(language);
  rows.sort((a, b) => {
    if (!a.label || !b.label) return Number(!a.label) - Number(!b.label) || a.index - b.index;
    return collation.compare(a.label, b.label) || a.index - b.index;
  });
  const originalAtNewIndex = rows.map(row => row.index);
  return {
    ok: true,
    node: originalAtNewIndex.every((index, position) => index === position)
      ? node : { ...node, children: rows.map(row => row.item) },
    originalAtNewIndex,
  };
}
