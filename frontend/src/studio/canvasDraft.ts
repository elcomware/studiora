import { postTemplate, templateFor, type DNode, type Doc, type PostView } from "./doc";

export type CanvasDraft = { design: Doc; pageId: string; view: PostView; language?: string };

// Project the visible draft, not the saved document. Keep route and language
// summaries for links to pages that do not belong to the visible tree.
export function canvasPayload(draft: CanvasDraft): CanvasDraft {
  const { design, pageId, view, language } = draft;
  const activePage = design.pages?.find((page) => page.id === pageId);
  const layout = view ? postTemplate(design, view) : templateFor(design, activePage);
  const partsById = new Map((design.parts ?? []).map((part) => [part.id, part]));
  const partIds = new Set<string>();
  const menuIds = new Set<string>();
  let resourceMenu = false;
  const walk = (nodes: DNode[] | null | undefined) => {
    for (const node of nodes ?? []) {
      if (node.type === "part") includePart(node.props?.ref);
      if (node.type === "menu" && node.props?.menu) {
        menuIds.add(node.props.menu);
        if (node.props.menuDisplay === "resources") resourceMenu = true;
      }
      walk(node.children);
    }
  };
  const includePart = (id: string | undefined) => {
    if (!id || partIds.has(id)) return;
    partIds.add(id);
    walk(partsById.get(id)?.nodes);
  };
  walk(layout?.nodes);
  includePart(layout?.sidebar?.part);
  if (!view) walk(activePage?.nodes);

  return {
    pageId, view, ...(language && { language }),
    design: {
      schema: design.schema, revision: design.revision,
      meta: design.meta,
      tokens: design.tokens,
      site: design.site ? {
        language: design.site.language,
        locales: design.site.locales,
        direction: design.site.direction,
        customCss: design.site.customCss,
        seo: resourceMenu && design.site.seo?.baseUrl ? { baseUrl: design.site.seo.baseUrl } : undefined,
      } : design.site,
      pages: design.pages?.map((page) => (!view && page === activePage) ? page : ({
        id: page.id, slug: page.slug, title: page.title, status: page.status,
        home: page.home, language: page.language, translationOf: page.translationOf, belongsTo: page.belongsTo, translations: page.translations, nodes: null,
      })) ?? null,
      // The document validator still requires the reserved index template.
      templates: design.templates?.flatMap((item) => item === layout ? [item] :
        item.id === "index" ? [{ id: item.id, name: item.name, nodes: null }] : []) ?? null,
      parts: design.parts?.filter((part) => partIds.has(part.id)) ?? null,
      menus: design.menus?.filter((menu) => menuIds.has(menu.id)) ?? null,
    },
  };
}
