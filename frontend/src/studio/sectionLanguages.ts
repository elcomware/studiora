import { getNode, parsePath, primaryLanguage, updateNode, type DNode, type Doc, type Translation } from "./doc";

// A section of a page can show only in some of the page's languages
// (internal/domain/design/section_languages.go).

/** The page's own language, in the languages of a section. */
export const inOriginal = "original";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Whether visitors in a language get a section; "" is the page's own. */
export const shownIn = (section: DNode | undefined, tag: string): boolean =>
  !section?.languages?.length || section.languages.some((item) => same(item, tag || inOriginal));

/** The language of a section's own words, beside which its translations sit:
 * "" for the page's own. */
export const writtenIn = (section: DNode | undefined): string => shownIn(section, "") ? "" : section!.languages![0];

/** The section of a page that holds an element. */
export function sectionAt(doc: Doc, path: string): { path: string; node: DNode } | undefined {
  const place = parsePath(path);
  if (place?.scope !== "page" || !place.indexes.length) return undefined;
  const at = `page:${place.id}/${place.indexes[0]}`, node = getNode(doc, at);
  return node && { path: at, node };
}

/** Whether an element's own words are in this language already. */
export const isOwnLanguage = (doc: Doc, path: string, tag: string): boolean => {
  const own = writtenIn(sectionAt(doc, path)?.node);
  return !!own && same(own, tag);
};

/** Makes another language the one an element's own words are in. The words
 * they replace stay beside them, as that language's translation. */
function rewrite(node: DNode, from: string, to: string, fields: (node: DNode) => string[]): DNode {
  const children = node.children?.map((child) => rewrite(child, from, to, fields));
  const next: DNode = children ? { ...node, children } : node;
  const names = fields(node), said = node.translations?.[to]?.words ?? {};
  if (!names.length) return next;
  const props = { ...node.props }, old: Translation = { words: {}, from: {} };
  const translations = structuredClone(node.translations ?? {});
  delete translations[to];
  for (const name of names) {
    const was = props[name] ?? "", now = said[name]?.trim() ? said[name] : was;
    old.words[name] = was;
    old.from![name] = now;
    props[name] = now;
    // What fitted the words before still fits what they mean.
    for (const other of Object.values(translations)) if (other.from?.[name] === was) other.from[name] = now;
    if (name !== "text") continue;
    if (props.rich) old.words.rich = props.rich;
    if (said.text?.trim()) { if (said.rich) props.rich = said.rich; else delete props.rich; }
  }
  translations[from] = old;
  return { ...next, props, translations };
}

/** Shows a section in these languages only; all of them is no choice at all. */
export function showIn(doc: Doc, path: string, tags: string[], fields: (node: DNode) => string[]): Doc {
  const locales = doc.site?.locales ?? [];
  const order = [inOriginal, ...locales.map(({ tag }) => tag)];
  const languages = order.filter((tag) => tags.some((item) => same(item, tag)));
  if (!languages.length) return doc;
  const all = [inOriginal, ...locales.filter(({ onPage }) => onPage).map(({ tag }) => tag)].every((tag) => languages.includes(tag));
  return updateNode(doc, path, ({ languages: before, ...node }) => {
    const next: DNode = all ? node : { ...node, languages };
    const from = writtenIn({ ...node, languages: before }), to = writtenIn(next), own = primaryLanguage(doc);
    if (same(from, to)) return next;
    return rewrite(next, from || own, to || own, fields);
  });
}

/** A new language gets the sections the page has in its own language. */
export function withLanguage(doc: Doc, tag: string): Doc {
  if (!doc.pages?.some((page) => page.nodes?.some((node) => node.languages?.length && shownIn(node, "")))) return doc;
  return { ...doc, pages: doc.pages.map((page) => ({ ...page, nodes: page.nodes?.map((node) =>
    node.languages?.length && shownIn(node, "") && !shownIn(node, tag) ? { ...node, languages: [...node.languages, tag] } : node) ?? page.nodes })) };
}
