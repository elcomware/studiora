import { formatPath, getNode, insert, insertable, parentOf, parsePath, type Doc, type DNode } from "./doc";

export function emptyCanvasTarget(doc: Doc, path: string): DNode | undefined {
  const p = parsePath(path);
  if (!p?.indexes.length || formatPath(p) !== path) return;
  const target = getNode(doc, path);
  if (!target || target.children?.length || target.props?.gridCell === "true") return;
  if (target.type === "group" && !target.props?.sectionSlot && !target.props?.sectionCategory &&
      target.props?.layout !== "grid") return target;
  if (target.type === "column" && getNode(doc, parentOf(path))?.type === "columns") return target;
}

export function emptyCanvasChoices(doc: Doc, path: string, target: DNode) {
  const p = parsePath(path);
  if (!p || emptyCanvasTarget(doc, path) !== target) return [];
  return insertable(doc, p.scope, target.type).filter(s =>
    s.type === "paragraph" || s.type === "heading" || s.type === "image");
}

export function addEmptyCanvasContent(doc: Doc, path: string, target: DNode, choice: string) {
  const selected = emptyCanvasChoices(doc, path, target).find(s => s.type === choice);
  return selected ? insert(doc, path, selected.make(doc)) : null;
}
