import { makeGrid, type GridSize } from "./gridShape";
import { columnWidths, getNode, insert, insertable, makeRow, parentOf, parsePath, spec, type Doc } from "./doc";

export type ContainerPlacement = { into: string; relation: "inside" | "after" | "end"; anchor: string; index?: number };

export function containerPlacement(doc: Doc, selected: string, fallback: string, anchored = false): ContainerPlacement | null {
  const allowed = (into: string) => {
    const p = parsePath(into);
    if (!p) return false;
    const roots = p.scope === "page" ? doc.pages : p.scope === "part" ? doc.parts : doc.templates;
    if (!roots?.some((root) => root.id === p.id)) return false;
    const parent = p.indexes.length ? getNode(doc, into) : undefined;
    if (p.indexes.length && (!parent || !spec(parent.type)?.container)) return false;
    const candidates = insertable(doc, p.scope, parent?.type);
    return candidates.some((s) => s.type === "group") && candidates.some((s) => s.type === "columns");
  };

  const parsed = parsePath(selected);
  if (parsed?.indexes.length && getNode(doc, selected)) {
    if (allowed(selected)) return { into: selected, relation: "inside", anchor: selected };
    const parent = parentOf(selected);
    if (allowed(parent)) return {
      into: parent, index: parsed.indexes[parsed.indexes.length - 1] + 1, relation: "after", anchor: selected,
    };
    // A restricted child collection (e.g. rows inside a table) cannot hold
    // either container. Keep the insertion in the same part/page/template.
    fallback = `${parsed.scope}:${parsed.id}`;
  }
  if (anchored) return parsed && !parsed.indexes.length && allowed(selected) ?
    { into: selected, relation: "end", anchor: selected } : null;
  return allowed(fallback) ? { into: fallback, relation: "end", anchor: fallback } : null;
}

export function insertContainer(doc: Doc, target: ContainerPlacement, choice: string, size?: GridSize) {
  const layout = choice === "group" || choice === "section" ? "stack" : choice === "group-row" ? "row" :
    choice === "group-constrained" ? "constrained" : choice === "group-wrap" ? "wrap" : "";
  const node = layout ? { ...spec("group")!.make(doc), props: { layout, ...(choice === "section" ? { tag: "section" } : {}) } } :
    choice === "adaptive-grid" ? { type: "group", props: { layout: choice, gridMinCardWidth: "240" }, children: [] } :
    choice === "grid" && size ? makeGrid(size) : columnWidths(choice) ? makeRow(choice, true) : null;
  return node ? insert(doc, target.into, node, target.index) : null;
}
