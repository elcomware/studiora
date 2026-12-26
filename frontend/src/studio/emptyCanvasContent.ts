import { searchable } from "../i18n/ribbon";
import { ribbonCaption } from "../i18n/ribbonFrench";
import { readGridPlacement } from "./gridPlacement";
import { formatPath, formAround, getNode, insert, insertable, parentOf, parsePath, type Doc, type DNode } from "./doc";

const typedContainers = new Set(["list", "description-list", "slideshow", "tabs", "choice", "social-links"]);

export function canvasContentTarget(doc: Doc, path: string): DNode | undefined {
  const p = parsePath(path);
  if (!p?.indexes.length || formatPath(p) !== path) return;
  const target = getNode(doc, path);
  if (!target) return;
  if (target.props?.gridCell === "true") {
    // A whole grid delegates to its first cell in the generic insertion
    // model. Here the user has to choose a real, uncovered cell explicitly.
    const grid = getNode(doc, parentOf(path));
    const placement = grid && readGridPlacement(grid);
    const index = p.indexes[p.indexes.length - 1];
    return placement && !placement.covered.has(index) ? target : undefined;
  }
  if (typedContainers.has(target.type) || target.type === "slide" || target.type === "tab" || target.type === "details" || target.type === "form" ||
      target.type === "area" && p.scope !== "page") return target;
  if (target.type === "group" && !target.props?.sectionSlot && !target.props?.sectionCategory &&
      target.props?.layout !== "grid") return target;
  if (target.type === "column" && getNode(doc, parentOf(path))?.type === "columns") return target;
}

// Defaults which can be added as one authored edit. Menus, media workflows,
// structured rows and other specialised tools keep their existing flows.
const quickChoices = ["heading", "paragraph", "image", "button", "quote", "separator", "spacer", "group", "details",
  "description-list", "icon", "slideshow", "tabs", "choice"];

export function canvasContentChoices(doc: Doc, path: string, target: DNode, query = "", recent: readonly string[] = []) {
  const p = parsePath(path);
  if (!p || canvasContentTarget(doc, path) !== target) return [];
  const terms = searchable(query).trim().split(/\s+/);
  const inForm = formAround(doc, path) !== "";
  const allowed = insertable(doc, p.scope, target.type, inForm);
  const choices = typedContainers.has(target.type) ? allowed.map(choice => choice.type) : inForm ? ["form-field", ...quickChoices] : quickChoices;
  return [...new Set([...recent, ...choices])].flatMap(type => {
    if (!choices.includes(type)) return [];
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
