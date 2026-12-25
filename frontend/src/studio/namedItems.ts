import { duplicate, getNode, insert, move, remove, setProp, spec, type DNode, type Doc } from "./doc";

// The tabs of a Tabs element and the options of a Choice: each has a name, an
// order, and at most one of them is marked.

/** The tab visitors see first: the one marked, or the first. */
export const firstTab = (tabs: DNode): number => Math.max(0, markedItem(tabs, "open"));

export const markedItem = (group: DNode, key: string): number => (group.children ?? []).findIndex((item) => item.props?.[key] === "true");

export const nameItem = (doc: Doc, path: string, index: number, name: string): Doc =>
  name.trim() ? setProp(doc, `${path}/${index}`, "text", name) : doc;

export const addItem = (doc: Doc, path: string, type: string): Doc | null => insert(doc, path, spec(type)!.make(doc))?.doc ?? null;

/** Takes an item to another place; the ones between close up. */
export const moveItem = (doc: Doc, path: string, from: number, to: number): Doc => {
  const count = getNode(doc, path)?.children?.length ?? 0;
  if (from < 0 || to < 0 || from >= count || to >= count) return doc;
  let next = doc;
  for (let at = from; at !== to; at += Math.sign(to - from)) next = move(next, `${path}/${at}`, to > at ? 1 : -1).doc;
  return next;
};

/** Copies an item to the place after it. Only one item is marked, so the copy never is. */
export const copyItem = (doc: Doc, path: string, index: number, mark: string): Doc | null => {
  const copy = duplicate(doc, `${path}/${index}`);
  return copy && (getNode(copy.doc, copy.path)?.props?.[mark] ? setProp(copy.doc, copy.path, mark, "") : copy.doc);
};

export const removeItem = (doc: Doc, path: string, index: number): Doc => remove(doc, `${path}/${index}`);

/** Marks one item, or none with -1. */
export const markItem = (doc: Doc, path: string, key: string, index: number): Doc =>
  (getNode(doc, path)?.children ?? []).reduce((next, item, at) => {
    const value = at === index ? "true" : "";
    return (item.props?.[key] ?? "") === value ? next : setProp(next, `${path}/${at}`, key, value);
  }, doc);

// The first tab opens by itself, so it needs no mark.
export const openFirst = (doc: Doc, path: string, index: number): Doc => markItem(doc, path, "open", index || -1);

// An answer's name and value, as the design accepts them (see choice.go).
const reserved = new Set(("attachment author cat category day error feed hour m minute monthnum name order orderby p page paged pagename " +
  "post post_type preview s search second tag taxonomy term type w year").split(" "));
export type LinkWordIssue = "" | "shape" | "reserved";
export const linkNameIssue = (name: string): LinkWordIssue =>
  !/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(name) ? "shape" : reserved.has(name) ? "reserved" : "";
export const linkValueIssue = (value: string): LinkWordIssue => !value || /^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(value) ? "" : "shape";
