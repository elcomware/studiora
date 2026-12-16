import { getNode, parentOf, parsePath, updateNode, type DNode, type Doc } from "./doc";

export type ColumnRemoval = {
  row: DNode;
  path: string;
  index: number;
  neighbor: number;
  filled: boolean;
  destinations: number[];
};

export type ColumnContentChoice = { action: "merge" | "delete" } | { action: "move"; destination: number };

export function planColumnRemoval(doc: Doc, column: string): ColumnRemoval | undefined {
  const parsed = parsePath(column);
  if (!parsed || parsed.indexes.length < 2 || getNode(doc, column)?.type !== "column") return;
  const path = parentOf(column);
  const row = getNode(doc, path);
  const cells = row?.children;
  const index = parsed.indexes[parsed.indexes.length - 1];
  if (row?.type !== "columns" || !cells || cells.some(cell => cell.type !== "column")) return;
  return {
    row, path, index, neighbor: index > 0 ? index - 1 : 1,
    filled: !!cells[index].children?.length,
    destinations: cells.map((_, i) => i).filter(i => i !== index),
  };
}

export function applyColumnRemoval(doc: Doc, plan: ColumnRemoval, choice: ColumnContentChoice) {
  if (!plan.destinations.length || getNode(doc, plan.path) !== plan.row) return null;
  const cells = plan.row.children!;
  const source = cells[plan.index];
  const destination = choice.action === "merge" ? plan.neighbor : choice.action === "move" ? choice.destination : -1;
  if (choice.action !== "delete" && !plan.destinations.includes(destination)) return null;
  const children = cells.flatMap((cell, index) => {
    if (index === plan.index) return [];
    if (index !== destination || !source.children?.length) return [cell];
    const content = cell.children ?? [];
    // Merging into the right neighbor prepends the removed column's
    // contents, so the normal reading order does not change.
    return [{ ...cell, children: choice.action === "merge" && destination > plan.index
      ? [...source.children, ...content] : [...content, ...source.children] }];
  });
  return { doc: updateNode(doc, plan.path, row => ({ ...row, children })), path: plan.path };
}
