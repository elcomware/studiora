import { ribbonCaption, searchable } from "../i18n/ribbon";
import { formatPath, getNode, insert, insertable, parentOf, parsePath, type Doc, type DNode } from "./doc";

export function canvasContentTarget(doc: Doc, path: string): DNode | undefined {
  const p = parsePath(path);
  if (!p?.indexes.length || formatPath(p) !== path) return;
  const target = getNode(doc, path);
  if (!target || target.props?.gridCell === "true") return;
  if (target.type === "group" && !target.props?.sectionSlot && !target.props?.sectionCategory &&
      target.props?.layout !== "grid") return target;
  if (target.type === "column" && getNode(doc, parentOf(path))?.type === "columns") return target;
}

// Defaults which can be added as one authored edit. Menus, media workflows,
// structured rows and other specialised tools keep their existing flows.
const quickChoices = ["heading", "paragraph", "image", "button", "quote", "separator", "spacer", "group", "details"];

export function canvasContentChoices(doc: Doc, path: string, target: DNode, query = "", recent: readonly string[] = []) {
  const p = parsePath(path);
  if (!p || canvasContentTarget(doc, path) !== target) return [];
  const terms = searchable(query).trim().split(/\s+/);
  const allowed = insertable(doc, p.scope, target.type);
  return [...new Set([...recent, ...quickChoices])].flatMap(type => {
    if (!quickChoices.includes(type)) return [];
    const option = allowed.find(choice => choice.type === type);
    if (!option) return [];
    const words = searchable(`${option.label} ${ribbonCaption("fr", option.label)} ${option.type}`);
    return terms.every(term => words.includes(term)) ? [option] : [];
  });
}

export function addCanvasContent(doc: Doc, path: string, target: DNode, choice: string) {
  const selected = canvasContentChoices(doc, path, target).find(s => s.type === choice);
  return selected ? insert(doc, path, selected.make(doc)) : null;
}
