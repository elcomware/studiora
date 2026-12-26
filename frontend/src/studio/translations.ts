import wordFields from "../../../internal/domain/design/words.json";
import { alternateLanguage, getNode, primaryLanguage, templateFor, updateNode, updatePage, type ContentLocale, type DNode, type Doc, type Menu, type MenuItem, type Page, type Translations } from "./doc";
import { itemAt, updateItem } from "./menus";
import { isOwnLanguage, shownIn, writtenIn } from "./sectionLanguages";

// One page can hold its words in several languages. The words of another
// language sit beside the original ones, on the element, page or menu item
// they belong to (internal/domain/design/translations.go).

export type WordState = "ready" | "missing" | "check";
/** One text a visitor reads: where it stands, and how far it is translated. */
export type Word = { path: string; field: string; original: string; state: WordState };

export const onPageLanguages = (doc: Doc): ContentLocale[] => (doc.site?.locales ?? []).filter((locale) => locale.onPage);

/** The free Studiora holds two languages on each page, and an add-on can allow
 * more. Opening, saving and exporting never ask: a project with more
 * languages stays whole. */
export const canAddLanguage = (doc: Doc, permissions: readonly string[] = []): boolean =>
  onPageLanguages(doc).length < 1 || permissions.includes("languages");

/** The separate page that holds a page's version in a language, if any. */
export const separateVersion = (doc: Doc, page: Page, tag: string): Page | undefined =>
  doc.pages?.find((other) => other.translationOf === page.id && alternateLanguage(doc, other) === tag);

/** The languages the words of this page are written in, besides its own. */
export const languagesOn = (doc: Doc, page: Page | undefined): ContentLocale[] =>
  !page || page.translationOf || alternateLanguage(doc, page) ? [] : onPageLanguages(doc).filter(({ tag }) => !separateVersion(doc, page, tag));

export const nodeFields = (node: DNode): string[] =>
  ((wordFields as Record<string, string[]>)[node.type] ?? []).filter((field) => field !== "rich" && !!node.props?.[field]?.trim());

export function wordState(said: Translations | null | undefined, tag: string, field: string, original: string): WordState {
  const at = said?.[tag];
  if (!at?.words[field]?.trim()) return "missing";
  return (at.from?.[field] ?? original) === original ? "ready" : "check";
}

/** Writes words in a language, and remembers the original they came from.
 * Words left empty go, so visitors read the original again. */
export function translate(said: Translations | null | undefined, tag: string, words: Record<string, string>, originals: Record<string, string>): Translations | undefined {
  const at = { words: { ...said?.[tag]?.words }, from: { ...said?.[tag]?.from } };
  for (const [field, value] of Object.entries(words)) {
    if (value.trim()) {
      at.words[field] = value;
      if (originals[field] !== undefined) at.from[field] = originals[field];
    } else {
      delete at.words[field];
      delete at.from[field];
    }
  }
  const next = { ...said, [tag]: at };
  if (!Object.keys(at.words).length) delete next[tag];
  return Object.keys(next).length ? next : undefined;
}

const menuFields = ["label", "description", "groupTitle", "panel.title", "panel.intro", "panel.link", "panel.caption"];
export const menuWord = (item: MenuItem, field: string): string => {
  const [key, part] = field.split(".");
  return (part ? item.panel?.[part as "title"] : item[key as "label"]) ?? "";
};

const menuPlace = (field: string) => {
  const match = /^menu:([^/]+)((?:\/\d+)+):(.+)$/.exec(field);
  return match && { id: match[1], path: match[2].slice(1).split("/").map(Number), key: match[3] };
};

const pageFields: Record<string, (page: Page) => { key: string; original: string }> = {
  "page:title": (page) => ({ key: "title", original: page.title }),
  "page:slug": (page) => ({ key: "slug", original: page.slug }),
  "page:seoTitle": (page) => ({ key: "seoTitle", original: page.seo?.title ?? "" }),
  "page:seoDescription": (page) => ({ key: "seoDescription", original: page.seo?.description ?? "" }),
};

/** What a text field on the canvas belongs to: its original words and the
 * translations beside them. The site's name is the same in every language. */
function wordAt(doc: Doc, pageId: string, path: string, field: string) {
  const place = menuPlace(field);
  if (place) {
    const menu = doc.menus?.find((item) => item.id === place.id);
    const item = menu && itemAt(menu, place.path);
    return item && { key: place.key, original: menuWord(item, place.key), said: item.translations };
  }
  if (pageFields[field]) {
    const page = doc.pages?.find((item) => item.id === pageId);
    return page && { ...pageFields[field](page), said: page.translations };
  }
  const node = field.includes(":") ? undefined : getNode(doc, path);
  return node && nodeFields(node).includes(field) ? { key: field, original: node.props?.[field] ?? "", said: node.translations } : undefined;
}

export function readWord(doc: Doc, pageId: string, path: string, field: string, tag: string) {
  const at = wordAt(doc, pageId, path, field);
  if (!at) return undefined;
  const said = at.said?.[tag], words = said?.words, from = said?.from;
  // Bold words and links of the original, which plain text would lose.
  const styled = at.key === "text" && !field.includes(":") ? getNode(doc, path)?.props?.rich ?? "" : "";
  // A section made for this language says it in its own words.
  if (!field.includes(":") && isOwnLanguage(doc, path, tag)) return { original: at.original, styled, text: at.original, rich: styled, from: "", state: "ready" as WordState };
  return { original: at.original, styled, text: words?.[at.key] ?? "", rich: at.key === "text" ? words?.rich ?? "" : "", from: from?.[at.key] ?? "",
    state: wordState(at.said, tag, at.key, at.original) };
}

/** `from` names another original than the present one, "" for none yet: the
 * words then wait for another look. */
export function writeWord(doc: Doc, pageId: string, path: string, field: string, tag: string, value: { text: string; rich?: string; from?: string }): Doc {
  const at = wordAt(doc, pageId, path, field);
  if (!at) return doc;
  if (!field.includes(":") && isOwnLanguage(doc, path, tag)) return updateNode(doc, path, (node) => {
    const props = { ...node.props, [at.key]: value.text };
    if (at.key === "text") { if (value.rich) props.rich = value.rich; else delete props.rich; }
    return { ...node, props };
  });
  const words = { [at.key]: value.text, ...(at.key === "text" && { rich: value.text.trim() ? value.rich ?? "" : "" }) };
  const translations = translate(at.said, tag, words, { [at.key]: value.from ?? at.original });
  if (pageFields[field]) return updatePage(doc, pageId, { translations });
  const place = menuPlace(field);
  if (place) return updateItem(doc, place.id, place.path, { translations });
  return updateNode(doc, path, ({ translations: _, ...node }) => translations ? { ...node, translations } : node);
}

/** Says that a translation still fits an original that changed since. */
export function keepWord(doc: Doc, pageId: string, path: string, field: string, tag: string): Doc {
  const now = readWord(doc, pageId, path, field, tag);
  const rich = field === "text" ? getNode(doc, path)?.props?.rich : "";
  return now ? writeWord(doc, pageId, path, field, tag, now.text ? { text: now.text, rich: now.rich } : { text: now.original, rich: rich ?? "" }) : doc;
}

export function menuWords(menu: Menu, path: string, tag: string): Word[] {
  const out: Word[] = [];
  const walk = (items: MenuItem[] | null | undefined, at: string) => items?.forEach((item, index) => {
    for (const key of menuFields) {
      const original = menuWord(item, key);
      if (original.trim()) out.push({ path, field: `${at}/${index}:${key}`, original, state: wordState(item.translations, tag, key, original) });
    }
    walk(item.items, `${at}/${index}`);
  });
  walk(menu.items, `menu:${menu.id}`);
  return out;
}

/** Every text on a page to say in a language, in the order visitors meet it,
 * header to footer. Sections that do not show in it, or are its own, need none. */
export function pageWords(doc: Doc, page: Page, tag: string): Word[] {
  const out: Word[] = ["page:title", "page:seoTitle", "page:seoDescription"].flatMap((field) => {
    const { key, original } = pageFields[field](page);
    return original.trim() ? [{ path: "", field, original, state: wordState(page.translations, tag, key, original) }] : [];
  });
  const seen = new Set<string>();
  const once = (key: string) => !seen.has(key) && !!seen.add(key);
  const walk = (nodes: DNode[] | null | undefined, scope: string) => nodes?.forEach((node, index) => {
    const path = `${scope}/${index}`;
    if (scope === `page:${page.id}` && (!shownIn(node, tag) || writtenIn(node).toLowerCase() === tag.toLowerCase())) return;
    for (const field of nodeFields(node)) {
      const original = node.props?.[field] ?? "";
      out.push({ path, field, original, state: wordState(node.translations, tag, field, original) });
    }
    if (node.type === "content") walk(page.nodes, `page:${page.id}`);
    if (node.type === "part") part(node.props?.ref);
    const menu = node.type === "menu" && doc.menus?.find((item) => item.id === node.props?.menu);
    if (menu && once(`menu:${menu.id}`)) out.push(...menuWords(menu, path, tag));
    walk(node.children, path);
  });
  const part = (id: string | undefined) => {
    const found = doc.parts?.find((item) => item.id === id);
    if (found && once(`part:${found.id}`)) walk(found.nodes, `part:${found.id}`);
  };
  const layout = templateFor(doc, page);
  walk(layout?.nodes, `template:${layout?.id}`);
  part(layout?.sidebar?.part);
  return out;
}

/** Gives a language a font of its own, or the site's fonts again. */
export function languageFont({ font: _, headingLineHeight: __, ...locale }: ContentLocale, font = "", headings = __ ?? ""): ContentLocale {
  return font ? { ...locale, font, ...(headings && { headingLineHeight: headings }) } : locale;
}

/** A language's own name for itself, and the way it reads. */
export function describeLanguage(tag: string): { label: string; direction: "ltr" | "rtl" } {
  let label = "";
  try {
    label = new Intl.DisplayNames(tag, { type: "language", fallback: "none" }).of(tag) ?? "";
  } catch { /* An unusual tag gets its name from the author. */ }
  return { label: label && label.charAt(0).toLocaleUpperCase(tag) + label.slice(1),
    direction: /^(ar|arc|ckb|dv|fa|he|ps|sd|ug|ur|yi)\b/i.test(tag) ? "rtl" : "ltr" };
}

/** The language bar's name for the site's own language. */
export const primaryLabel = (doc: Doc): string => describeLanguage(primaryLanguage(doc)).label || primaryLanguage(doc);
