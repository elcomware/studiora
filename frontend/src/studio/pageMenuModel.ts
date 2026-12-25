import type { Doc, Menu, MenuItem } from "./doc";
import { addItem, itemAt, MAX_DEPTH } from "./menus";

type MenuLocation = { path: number[]; labels: string[] };

function visitMenu(
  items: MenuItem[] | null | undefined,
  visit: (item: MenuItem, location: MenuLocation) => void,
  ancestors: MenuLocation = { path: [], labels: [] },
) {
  for (const [index, item] of (items ?? []).entries()) {
    const location = { path: [...ancestors.path, index], labels: [...ancestors.labels, item.label] };
    visit(item, location);
    visitMenu(item.items, visit, location);
  }
}

function canUseParent(doc: Doc, menu: Menu, path: number[]): boolean {
  if (path.length >= MAX_DEPTH) return false;
  // A hidden draft anywhere along the trail makes this a poor public destination.
  return path.every((_, i) => {
    const item = itemAt(menu, path.slice(0, i + 1));
    return !!item && (!item.page || !!doc.pages?.some((page) => page.id === item.page && page.status === "publish"));
  });
}

export function menuParents(doc: Doc, menu: Menu): MenuLocation[] {
  const parents: MenuLocation[] = [];
  visitMenu(menu.items, (_, location) => {
    if (canUseParent(doc, menu, location.path)) parents.push(location);
  });
  return parents;
}

export function pageMenuPlacements(doc: Doc, pageId: string) {
  const placements: (MenuLocation & { menuId: string; menuName: string })[] = [];
  for (const menu of doc.menus ?? []) {
    visitMenu(menu.items, (item, location) => {
      if (item.page === pageId && !item.anchor) placements.push({ ...location, menuId: menu.id, menuName: menu.name });
    });
  }
  return placements;
}

/** The pages whose top-level items hold this page in a submenu. */
export function pageMenuSections(doc: Doc, pageId: string): string[] {
  const owners = pageMenuPlacements(doc, pageId).flatMap(({ menuId, path }) =>
    path.length > 1 ? doc.menus?.find(({ id }) => id === menuId)?.items?.[path[0]].page ?? [] : []);
  return [...new Set(owners)].filter((owner) => owner !== pageId);
}

// The one-click page action adds a normal navigation item. Changing labels,
// adjusting order or removing existing entries remains within Menu items.
export function appendPageToMenu(doc: Doc, pageId: string, menuId: string, parent: number[]): Doc {
  const page = doc.pages?.find(({ id }) => id === pageId);
  const menu = doc.menus?.find(({ id }) => id === menuId);
  if (!page || page.status !== "publish" || !page.title.trim() || !menu ||
      !canUseParent(doc, menu, parent) ||
      pageMenuPlacements(doc, pageId).some((placement) => placement.menuId === menuId)) return doc;
  return addItem(doc, menuId, parent, { label: page.title.trim(), page: pageId });
}
