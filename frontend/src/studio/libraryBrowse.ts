// Local view preferences only. The saved sections remain in Studio's library.
export type LibraryBrowse = { favourites: string[]; recent: string[] };
export type LibraryBrowseMode = "all" | "favourites" | "recent";
export const libraryBrowseKey = "studiora.library.browse.v1";
type Item = { id: string; name: string; label: string };
const MAX_FAVOURITES = 400, MAX_RECENT = 64;
const validID = (id: unknown): id is string => typeof id === "string" && /^[a-zA-Z0-9._-]{1,128}$/.test(id);

function bounded(ids: unknown, limit: number): string[] {
  if (!Array.isArray(ids)) return [];
  const valid = new Set<string>();
  for (const id of ids) {
    if (validID(id)) valid.add(id);
    if (valid.size >= limit) break;
  }
  return [...valid];
}

export function parseLibraryBrowse(raw: string | null): LibraryBrowse {
  try {
    const saved = JSON.parse(raw ?? "null");
    return { favourites: bounded(saved?.favourites, MAX_FAVOURITES), recent: bounded(saved?.recent, MAX_RECENT) };
  } catch { return { favourites: [], recent: [] }; }
}

const normalized = (value: string) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();

export function browseLibrary<T extends Item>(items: readonly T[], mode: LibraryBrowseMode, query: string,
  prefs: LibraryBrowse): T[] {
  const words = normalized(query).split(/\s+/).filter(Boolean);
  const byID = new Map(items.map(item => [item.id, item]));
  const favourites = new Set(prefs.favourites);
  const visible = mode === "recent" ? prefs.recent.flatMap(id => {
    const item = byID.get(id);
    return item ? [item] : [];
  }) : mode === "favourites" ? items.filter(item => favourites.has(item.id)) : items;
  return visible.filter(item => {
    const haystack = normalized(`${item.name} ${item.label}`);
    return words.every(word => haystack.includes(word));
  });
}

export function rememberLibraryItem(prefs: LibraryBrowse, id: string): LibraryBrowse {
  return { ...prefs, recent: bounded([id, ...prefs.recent], MAX_RECENT) };
}

export function toggleLibraryFavourite(prefs: LibraryBrowse, id: string): LibraryBrowse {
  return { ...prefs, favourites: prefs.favourites.includes(id)
    ? prefs.favourites.filter(f => f !== id)
    : bounded([id, ...prefs.favourites], MAX_FAVOURITES) };
}
