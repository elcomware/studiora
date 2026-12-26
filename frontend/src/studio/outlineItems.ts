import { alternateLanguage, partRefs, postTemplate, primaryLanguage, templateFor, type Doc, type PostView } from "./doc";
import type { IconName } from "./icons";
import type { Message } from "../i18n/messages";
import { languagesOn } from "./translations";

export const outlineKinds = ["page", "shop", "article", "header", "footer", "area"] as const;
export type OutlineKind = (typeof outlineKinds)[number];

export const outlineKindLook: Record<OutlineKind, { icon: IconName; one: Message; many: Message }> = {
  page: { icon: "page", one: "studio.kindPage", many: "studio.kindPages" },
  shop: { icon: "tag", one: "studio.kindShop", many: "studio.kindShops" },
  article: { icon: "post", one: "studio.kindArticle", many: "studio.kindArticles" },
  header: { icon: "header", one: "studio.kindHeader", many: "studio.kindHeaders" },
  footer: { icon: "footer", one: "studio.kindFooter", many: "studio.kindFooters" },
  area: { icon: "part", one: "studio.kindArea", many: "studio.kindAreas" },
};

/** One row of the page outline. Pages keep their own id as key; the other
 * rows use their node scope, which can never be a page id. */
export interface OutlineItem {
  key: string;
  id: string;
  kind: OutlineKind;
  title: string;
  slug?: string;
  home?: boolean;
  status?: "draft" | "publish";
  /** Language tags. A shared header has those of every page that shows it. */
  languages: string[];
  /** For a page that holds another page's words in a language, that page. */
  versionOf?: string;
  /** The languages such pages hold for this one. */
  apart?: string[];
}

export const isPageItem = (item: OutlineItem) => item.kind === "page" || item.kind === "shop";

/** Everything a visitor can meet, pages first and in their own order. */
export function outlineItems(doc: Doc): OutlineItem[] {
  const primary = primaryLanguage(doc);
  const shop = new Set(["catalog", "product", "cart", "checkout"].map((role) => doc.site?.storefront?.[role as "cart"]).filter(Boolean));
  const partLanguages = new Map<string, Set<string>>();
  const templateRefs = new Map((doc.templates ?? []).map((template) =>
    [template.id, [...partRefs(template.nodes), ...(template.sidebar ? [template.sidebar.part] : [])]]));
  const shows = (template: string | undefined, language: string) => {
    for (const ref of templateRefs.get(template ?? "") ?? [])
      partLanguages.set(ref, (partLanguages.get(ref) ?? new Set()).add(language));
  };
  const apart = new Map<string, string[]>();
  for (const page of doc.pages ?? []) if (page.translationOf)
    apart.set(page.translationOf, [...(apart.get(page.translationOf) ?? []), alternateLanguage(doc, page) || primary]);
  const known = new Set((doc.pages ?? []).filter((page) => !page.translationOf).map(({ id }) => id));
  const pages = (doc.pages ?? []).map((page): OutlineItem => {
    const language = alternateLanguage(doc, page) || primary;
    const languages = [language, ...languagesOn(doc, page).map(({ tag }) => tag)];
    for (const tag of languages) shows(templateFor(doc, page)?.id, tag);
    return { key: page.id, id: page.id, kind: shop.has(page.id) ? "shop" : "page", title: page.title, slug: page.slug,
      home: page.home, status: page.status, languages, ...(apart.has(page.id) && { apart: apart.get(page.id) }),
      ...(page.translationOf && known.has(page.translationOf) && { versionOf: page.translationOf }) };
  });
  // Posts in every language share these layouts, so no language claims them.
  const articles = (["archive", "single"] as const).flatMap((id): OutlineItem[] => {
    const template = doc.templates?.find((item) => item.id === id);
    if (!template) return [];
    return [{ key: `template:${id}`, id, kind: "article", title: template.name, languages: [] }];
  });
  const parts = (doc.parts ?? []).filter((part) => part.nodes?.length).map((part): OutlineItem => ({
    key: `part:${part.id}`, id: part.id, kind: part.area === "header" || part.area === "footer" ? part.area : "area",
    title: part.name, languages: [...(partLanguages.get(part.id) ?? [])],
  }));
  const byKind = (kind: OutlineKind) => parts.filter((part) => part.kind === kind);
  return [...pages, ...articles, ...byKind("header"), ...byKind("footer"), ...byKind("area")];
}

/** One row for a page and its versions in other languages. Only a language
 * filter lists the versions, in place of their page. */
export function outlineRows(items: OutlineItem[], { kind, language, matches }: {
  kind: "" | OutlineKind; language: string; matches: (item: OutlineItem) => boolean;
}): OutlineItem[] {
  // A page is also found by the name it has in another language.
  const found = new Set(language ? [] : items.flatMap((item) => item.versionOf && matches(item) ? [item.versionOf] : []));
  return items.filter((item) => (!kind || item.kind === kind) && (language || !item.versionOf) &&
    matchesLanguage(item, language) && (matches(item) || found.has(item.key)));
}

/** A row without a language belongs to the whole site, so it always matches. */
export const matchesLanguage = (item: OutlineItem, language: string) =>
  !language || !item.languages.length || item.languages.includes(language);

export function sameOutlineItems(before: OutlineItem[], after: OutlineItem[]): boolean {
  return before === after || before.length === after.length && before.every((a, index) => {
    const b = after[index];
    return a.key === b.key && a.kind === b.kind && a.title === b.title && a.slug === b.slug && a.home === b.home &&
      a.status === b.status && a.languages.join() === b.languages.join() && a.versionOf === b.versionOf && a.apart?.join() === b.apart?.join();
  });
}

export interface OutlineLanguage { tag: string; label: string }

/** The site's own language first, named in the editor's language. */
export function outlineLanguages(doc: Doc, locale: string): OutlineLanguage[] {
  const primary = primaryLanguage(doc);
  let label = primary;
  try {
    label = new Intl.DisplayNames(locale, { type: "language" }).of(primary) ?? primary;
  } catch { /* An unusual tag still names itself. */ }
  return [{ tag: primary, label: label.charAt(0).toLocaleUpperCase(locale) + label.slice(1) },
    ...(doc.site?.locales ?? []).map(({ tag, label }) => ({ tag, label: label || tag }))];
}

/** The page to open so that a shared part is seen, the open one if it shows it. */
export function pageShowing(doc: Doc, partId: string, openId: string | undefined): string | undefined {
  const shows = (page: NonNullable<Doc["pages"]>[number]) => {
    const template = templateFor(doc, page);
    return template?.sidebar?.part === partId || partRefs(template?.nodes).includes(partId);
  };
  const pages = doc.pages ?? [];
  return (pages.find((page) => page.id === openId && shows(page)) ?? pages.find(shows))?.id;
}

/** The outline row that stands for what the canvas shows. */
export function openItemKey(doc: Doc, pageId: string | undefined, view: PostView): string | undefined {
  return view && postTemplate(doc, view)?.id === view ? `template:${view}` : pageId;
}
