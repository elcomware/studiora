import { maxReadableDesignSchema, type Doc } from "./doc";

export type BrowserDraft = { key: string; at: number; doc: Doc };
// Future records remain in storage.
export const maxReadableDraftSchema = maxReadableDesignSchema;
type Journal = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;

export const draftPrefix = (dir: string, project: string): string =>
  `studiora.pending.v1:${encodeURIComponent(project)}:${encodeURIComponent(dir)}:`;

export function writeBrowserDraft(storage: Journal, key: string, doc: Doc): void {
  storage.setItem(key, JSON.stringify({ at: Date.now(), doc }));
}

export function readBrowserDrafts(storage: Journal, prefix: string): BrowserDraft[] {
  const drafts: BrowserDraft[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    try {
      const item = JSON.parse(storage.getItem(key) ?? "null") as { at?: number; doc?: Doc } | null;
      const doc = item?.doc;
      if (typeof item?.at !== "number" || !doc || !Number.isSafeInteger(doc.schema) || doc.schema < 1 || doc.schema > maxReadableDraftSchema ||
        !Number.isSafeInteger(doc.revision) || doc.revision < 0 || !doc.meta || !doc.tokens || (doc.pages !== null && !Array.isArray(doc.pages))) continue;
      drafts.push({ key, at: item.at, doc });
    } catch {
      // Ignore unreadable entries, but do not delete user data.
    }
  }
  return drafts.sort((first, second) => second.at - first.at);
}
