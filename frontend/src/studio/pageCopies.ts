import { mirrorSides } from "./mirrorSides";
import { shownIn } from "./sectionLanguages";
import { addPage, alternateLanguage, partRefs, templateFor, unique, updatePage, type DNode, type Doc, type Page, type Part, type Template } from "./doc";

/** Languages a page has no version in yet. Only a page in the site's own
 * language can have versions. */
export function missingLanguages(doc: Doc, page: Page) {
  if (page.translationOf || alternateLanguage(doc, page)) return [];
  const made = new Set((doc.pages ?? []).filter((other) => other.translationOf === page.id).map((other) => alternateLanguage(doc, other)));
  return (doc.site?.locales ?? []).filter(({ tag, onPage }) => !onPage && !made.has(tag));
}

/** The layout that versions of pages with this page's layout already use in a language. */
function languageLayout(doc: Doc, page: Page | undefined, language: string): string | undefined {
  const pages = doc.pages ?? [];
  const layout = templateFor(doc, page)?.id;
  return pages.find((other) => other.language === language && other.template &&
    templateFor(doc, pages.find((original) => original.id === other.translationOf))?.id === layout)?.template;
}

/** Adds a new draft, in one of the site's other languages when one is given. */
export function addPageIn(doc: Doc, title: string, language = ""): { doc: Doc; id: string } {
  const added = addPage(doc, title);
  if (!language) return added;
  const template = languageLayout(doc, undefined, language);
  return { ...added, doc: updatePage(added.doc, added.id, { language, ...(template && { template }) }) };
}

/** Copies a page as a draft right after it. With a language, the copy is that
 * page's version in it, and takes the layout other versions of pages with the
 * same layout already use there. When the two languages read in opposite
 * directions, what the author placed by side changes side. */
export function duplicatePage(doc: Doc, id: string, title: string, language = ""): { doc: Doc; id: string } | null {
  const pages = doc.pages ?? [];
  const index = pages.findIndex((page) => page.id === id);
  const source = pages[index];
  if (!source || language && !missingLanguages(doc, source).some(({ tag }) => tag === language)) return null;
  const { home: _home, ...rest } = structuredClone(source);
  // Every page needs an address of its own, in each language too.
  for (const said of Object.values(rest.translations ?? {})) delete said.words.slug;
  if (language) delete rest.translations;
  const suffix = language ? language.toLowerCase() : "copy";
  const name = (taken: string[], base: string) => unique(`${base.slice(0, 40)}-${suffix}`.replace(/-copy(-copy)+$/, "-copy"), new Set(taken));
  const direction = (tag: string) => (doc.site?.locales?.find((locale) => locale.tag === tag) ?? doc.site)?.direction || "ltr";
  const copy: Page = { ...rest, title, status: "draft",
    id: name(pages.map((page) => page.id), source.id), slug: name(pages.map((page) => page.slug), source.slug) };
  if (language) {
    copy.language = language;
    copy.translationOf = source.id;
    copy.nodes = copy.nodes?.filter((node) => shownIn(node, language)).map(({ languages: _, ...node }) => node) ?? null;
    if (direction(language) !== direction("")) copy.nodes = mirrorSides(copy.nodes);
    const layout = languageLayout(doc, source, language);
    if (layout) copy.template = layout;
  }
  return { doc: { ...doc, pages: [...pages.slice(0, index + 1), copy, ...pages.slice(index + 1)] }, id: copy.id };
}

/** The header and footer the open layout really shows, in page order. */
export function shownRegions(doc: Doc, template: Template | undefined): Part[] {
  return partRefs(template?.nodes).flatMap((ref) =>
    doc.parts?.find((part) => part.id === ref && (part.area === "header" || part.area === "footer")) ?? []);
}

/** Whether another layout, or another page through this one, shows them too. */
export function sharesRegions(doc: Doc, page: Page): boolean {
  const template = templateFor(doc, page);
  const own = shownRegions(doc, template).map((part) => part.id);
  return own.length > 0 && (!!doc.pages?.some((other) => other.id !== page.id && templateFor(doc, other)?.id === template?.id) ||
    !!doc.templates?.some((other) => other.id !== template?.id && partRefs(other.nodes).some((ref) => own.includes(ref))));
}

/** Gives a page its own layout, header and footer, copied from what it shows. */
export function ownRegions(doc: Doc, pageId: string, layoutName: string): Doc | null {
  const page = doc.pages?.find((item) => item.id === pageId);
  const source = templateFor(doc, page);
  if (!page || !source || !sharesRegions(doc, page)) return null;
  const parts = [...(doc.parts ?? [])];
  const renamed = new Map<string, string>();
  for (const part of shownRegions(doc, source)) {
    if (renamed.has(part.id)) continue;
    const id = unique(`${part.area}-${page.id.slice(0, 40)}`, new Set(parts.map((item) => item.id)));
    parts.push({ ...structuredClone(part), id, name: `${part.name} (${page.title})` });
    renamed.set(part.id, id);
  }
  const relink = (nodes: DNode[] | null | undefined): DNode[] => (nodes ?? []).map((node) => ({
    ...node,
    ...(node.type === "part" && renamed.has(node.props?.ref ?? "") && { props: { ...node.props, ref: renamed.get(node.props!.ref!)! } }),
    ...(node.children && { children: relink(node.children) }),
  }));
  const shared = !!doc.pages?.some((other) => other.id !== page.id && templateFor(doc, other)?.id === source.id) || page.template !== source.id;
  const templates = doc.templates ?? [];
  const id = shared ? unique(`layout-${page.id.slice(0, 42)}`, new Set(templates.map((item) => item.id))) : source.id;
  const layout: Template = { ...structuredClone(source), id, name: shared ? layoutName : source.name, nodes: relink(source.nodes) };
  return {
    ...doc, parts,
    templates: shared ? [...templates, layout] : templates.map((item) => item.id === id ? layout : item),
    pages: doc.pages!.map((item) => item.id === page.id ? { ...item, template: id } : item),
  };
}
