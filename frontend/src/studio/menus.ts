import type { Doc, Menu, MenuItem } from "./doc";

// Menu editing (Menu tab, R5). Items are addressed by their index path
// in the menu ([1, 0] = first child of the second item). Every helper
// returns a new document; the Go validator stays the authority (labels,
// links, at most three levels).

export const MAX_DEPTH = 3;

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

// editMenu applies fn to a copy of a menu's item list.
export function editMenu(doc: Doc, menuId: string, fn: (items: MenuItem[]) => void): Doc {
  const next = clone(doc);
  const menu = next.menus?.find((m) => m.id === menuId);
  if (!menu) return doc;
  menu.items ??= [];
  fn(menu.items);
  prune(menu.items);
  return next;
}

// prune drops empty submenu lists, so the saved JSON stays as authored.
function prune(items: MenuItem[]) {
  for (const it of items) {
    if (it.items && it.items.length === 0) delete it.items;
    else if (it.items) prune(it.items);
  }
}

// listAt returns the list holding the item at path, and its index there.
function listAt(root: MenuItem[], path: number[]): [MenuItem[], number] | null {
  let list = root;
  for (const i of path.slice(0, -1)) {
    const item = list[i];
    if (!item) return null;
    item.items ??= [];
    list = item.items;
  }
  const i = path[path.length - 1];
  return i >= 0 && i < list.length ? [list, i] : null;
}

export function itemAt(menu: Menu, path: number[]): MenuItem | undefined {
  let list = menu.items ?? [];
  let item: MenuItem | undefined;
  for (const i of path) {
    item = list[i];
    if (!item) return undefined;
    list = item.items ?? [];
  }
  return item;
}

// height is how many levels an item occupies (1 for a leaf).
export function height(item: MenuItem): number {
  return 1 + Math.max(0, ...(item.items ?? []).map(height));
}

export function updateItem(doc: Doc, menuId: string, path: number[], patch: Partial<MenuItem>): Doc {
  return editMenu(doc, menuId, (root) => {
    const at = listAt(root, path);
    if (!at) return;
    const item = at[0][at[1]];
    Object.assign(item, patch);
    // An item links to a page or to a URL, never both.
    if (patch.page !== undefined) {
      delete item.url;
      if (!patch.anchor) delete item.anchor;
    }
    if (patch.url !== undefined) {
      delete item.page;
      delete item.anchor;
    }
  });
}

// addItem appends an item to the menu, or to an item's submenu.
export function addItem(doc: Doc, menuId: string, parent: number[], item: MenuItem): Doc {
  return editMenu(doc, menuId, (root) => {
    if (!parent.length) {
      root.push(item);
      return;
    }
    const at = listAt(root, parent);
    if (!at) return;
    const p = at[0][at[1]];
    p.items = [...(p.items ?? []), item];
  });
}

export function removeItem(doc: Doc, menuId: string, path: number[]): Doc {
  return editMenu(doc, menuId, (root) => {
    const at = listAt(root, path);
    if (at) at[0].splice(at[1], 1);
  });
}

// moveItem swaps an item with its previous (-1) or next (+1) sibling.
export function moveItem(doc: Doc, menuId: string, path: number[], delta: -1 | 1): Doc {
  return editMenu(doc, menuId, (root) => {
    const at = listAt(root, path);
    if (!at) return;
    const [list, i] = at;
    const j = i + delta;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
  });
}

// canIndent: the item has a previous sibling to nest under, and the
// result stays within MAX_DEPTH levels.
export function canIndent(menu: Menu, path: number[]): boolean {
  const item = itemAt(menu, path);
  return !!item && path[path.length - 1] > 0 && path.length + height(item) <= MAX_DEPTH;
}

// indentItem makes an item the last child of its previous sibling.
export function indentItem(doc: Doc, menuId: string, path: number[]): Doc {
  const menu = doc.menus?.find((m) => m.id === menuId);
  if (!menu || !canIndent(menu, path)) return doc;
  return editMenu(doc, menuId, (root) => {
    const [list, i] = listAt(root, path)!;
    const [item] = list.splice(i, 1);
    const prev = list[i - 1];
    prev.items = [...(prev.items ?? []), item];
  });
}

// outdentItem moves an item out of its parent, right after the parent.
export function outdentItem(doc: Doc, menuId: string, path: number[]): Doc {
  if (path.length < 2) return doc;
  return editMenu(doc, menuId, (root) => {
    const at = listAt(root, path);
    const parentAt = listAt(root, path.slice(0, -1));
    if (!at || !parentAt) return;
    const [item] = at[0].splice(at[1], 1);
    parentAt[0].splice(parentAt[1] + 1, 0, item);
  });
}

// addMenu creates an empty menu with an ID the validator accepts.
export function addMenu(doc: Doc, name: string): { doc: Doc; id: string } {
  const next = clone(doc);
  const menus = (next.menus ??= []);
  let base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  if (!/^[a-z0-9]/.test(base)) base = "menu";
  let id = base;
  for (let n = 2; menus.some((m) => m.id === id); n++) id = `${base}-${n}`;
  menus.push({ id, name: name.trim() || "Menu", items: [] });
  return { doc: next, id };
}

// menuUses counts menu nodes showing a menu; a menu in use is not removed.
export function menuUses(doc: Doc, menuId: string): number {
  let n = 0;
  const walk = (
    nodes: { type: string; props?: Record<string, string | undefined> | null; children?: unknown }[] | null | undefined,
  ) => {
    for (const node of nodes ?? []) {
      if (node.type === "menu" && node.props?.menu === menuId) n++;
      walk(node.children as typeof nodes);
    }
  };
  for (const owner of [...(doc.pages ?? []), ...(doc.parts ?? []), ...(doc.templates ?? [])]) walk(owner.nodes);
  return n;
}

export function removeMenu(doc: Doc, menuId: string): Doc {
  if (menuUses(doc, menuId)) return doc;
  const next = clone(doc);
  next.menus = (next.menus ?? []).filter((m) => m.id !== menuId);
  return next;
}

// canPlaceUnder checks the whole branch depth and prevents cycles.
export function canPlaceUnder(menu: Menu, source: number[], parent: number[]): boolean {
  const item = itemAt(menu, source);
  return !!item && (!parent.length || !!itemAt(menu, parent)) &&
    parent.length + height(item) <= MAX_DEPTH &&
    !(parent.length >= source.length && source.every((index, level) => parent[level] === index));
}

export function placeUnder(doc: Doc, menu: Menu, source: number[], parent: number[]): { doc: Doc; path: number[] } {
  if (!canPlaceUnder(menu, source, parent) ||
    (source.length === parent.length + 1 && parent.every((index, level) => source[level] === index))) {
    return { doc, path: source };
  }
  let path = source;
  const next = editMenu(doc, menu.id, (root) => {
    const from = listAt(root, source);
    // Resolve the destination first: removing a sibling can shift its path.
    const dest = parent.length ? listAt(root, parent) : null;
    if (!from || (parent.length && !dest)) return;
    const destItem = dest?.[0][dest[1]];
    const [item] = from[0].splice(from[1], 1);
    const items = destItem ? (destItem.items ??= []) : root;
    items.push(item);
    const locate = (list: MenuItem[], at: number[]): number[] | undefined => {
      for (const [index, child] of list.entries()) {
        const childPath = [...at, index];
        if (child === item) return childPath;
        const inside = locate(child.items ?? [], childPath);
        if (inside) return inside;
      }
    };
    path = locate(root, []) ?? source;
  });
  return { doc: next, path };
}
