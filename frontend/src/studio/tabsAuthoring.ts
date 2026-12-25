import { getNode, insert, move, remove, setProp, spec, type DNode, type Doc } from "./doc";

/** The tab visitors see first: the one marked, or the first. */
export const firstTab = (tabs: DNode): number => Math.max(0, (tabs.children ?? []).findIndex((tab) => tab.props?.open === "true"));

export const nameTab = (doc: Doc, path: string, index: number, name: string): Doc =>
  name.trim() ? setProp(doc, `${path}/${index}`, "text", name) : doc;

export const addTab = (doc: Doc, path: string): Doc | null => insert(doc, path, spec("tab")!.make(doc))?.doc ?? null;

export const moveTab = (doc: Doc, path: string, index: number, delta: -1 | 1): Doc => {
  const last = (getNode(doc, path)?.children?.length ?? 0) - 1;
  return index + delta < 0 || index + delta > last ? doc : move(doc, `${path}/${index}`, delta).doc;
};

export const removeTab = (doc: Doc, path: string, index: number): Doc => remove(doc, `${path}/${index}`);

export function openFirst(doc: Doc, path: string, index: number): Doc {
  // The first tab opens by itself, so it needs no mark.
  return (getNode(doc, path)?.children ?? []).reduce((next, tab, at) => {
    const value = index > 0 && at === index ? "true" : "";
    return (tab.props?.open ?? "") === value ? next : setProp(next, `${path}/${at}`, "open", value);
  }, doc);
}
