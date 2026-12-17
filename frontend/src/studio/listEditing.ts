import { formatPath, getNode, listDepthAt, listHeight, MAX_LIST_LEVELS, parentOf, parsePath, updateNode, type DNode, type Doc } from "./doc";

export type ListLevelDirection = "indent" | "outdent";
const last = <T>(items: readonly T[]): T | undefined => items[items.length - 1];

export function canChangeListLevel(doc: Doc, path: string, direction: ListLevelDirection): boolean {
  const parts = parsePath(path);
  const node = getNode(doc, path);
  if (!parts || node?.type !== "list-item") return false;
  const listPath = parentOf(path);
  if (getNode(doc, listPath)?.type !== "list") return false;
  const owner = parentOf(listPath);
  if (direction === "outdent") return getNode(doc, owner)?.type === "list-item" && getNode(doc, parentOf(owner))?.type === "list";
  if (last(parts.indexes) === 0) return false;
  return listDepthAt(doc, listPath) + 1 + listHeight(node) <= MAX_LIST_LEVELS;
}

// This is one document edit and undo unit. The selected item, any descendants
// and all rich text are moved, never reconstructed from the rendered document.
export function changeListLevel(doc: Doc, path: string, direction: ListLevelDirection): { doc: Doc; path: string } | null {
  if (!canChangeListLevel(doc, path, direction)) return null;
  const next = structuredClone(doc);
  const listPath = parentOf(path);
  const list = getNode(next, listPath)!;
  const items = list.children!;
  const index = last(parsePath(path)!.indexes)!;
  const count = items.length;
  const [item] = items.splice(index, 1);
  if (direction === "indent") {
    const target = items[index - 1];
    const lists = target.children ??= [];
    let inner = last(lists);
    if (!inner) {
      const props = { ...list.props };
      delete props.anchor;
      delete props.start;
      inner = { type: "list", props, children: [] };
      lists.push(inner);
    }
    const children = inner.children ??= [];
    children.push(item);
    return { doc: next, path: `${listPath}/${index - 1}/${lists.length - 1}/${children.length - 1}` };
  }
  const ownerPath = parentOf(listPath), outerPath = parentOf(ownerPath);
  const owner = getNode(next, ownerPath)!;
  const outer = getNode(next, outerPath)!;
  const owners = owner.children!;
  const listIndex = last(parsePath(listPath)!.indexes)!;
  const following = items.splice(index);
  // A ListItem can have multiple nested Lists. Move later ones as well,
  // otherwise their words would jump before the outdented item.
  const laterLists = owners.splice(listIndex + 1);
  if (!items.length) owners.splice(listIndex, 1);
  if (following.length || laterLists.length) {
    const nested = item.children ??= [];
    if (following.length) {
      const props = { ...list.props };
      if (items.length) delete props.anchor;
      if (props.ordered === "true") {
        const reverse = props.reversed === "true";
        const start = props.start ? Number(props.start) : reverse ? count : 1;
        const ordinal = start + (reverse ? -1 : 1) * (index + 1);
        if (ordinal >= 1) props.start = String(ordinal);
      }
      nested.push({ ...list, props, children: following });
    }
    nested.push(...laterLists);
  }
  const position = last(parsePath(ownerPath)!.indexes)! + 1;
  outer.children!.splice(position, 0, item);
  return { doc: next, path: `${outerPath}/${position}` };
}

// Keyboard nudges only swap siblings, sharing the exact existing item and child subtree.
export function nudgeListItem(doc: Doc, path: string, expected: DNode, delta: -1 | 1) {
  const parsed = parsePath(path), owner = parentOf(path);
  if (!parsed?.indexes.length || formatPath(parsed) !== path || (delta !== -1 && delta !== 1) ||
      expected.type !== "list-item") return null;
  const list = getNode(doc, owner), children = list?.children;
  const index = last(parsed.indexes)!;
  const adjacent = index + delta;
  if (list?.type !== "list" || !children || children[index] !== expected ||
      children[adjacent]?.type !== "list-item") return null;
  const next = children.slice();
  [next[index], next[adjacent]] = [next[adjacent], next[index]];
  return { doc: updateNode(doc, owner, current => ({ ...current, children: next })), path: `${owner}/${adjacent}` };
}
