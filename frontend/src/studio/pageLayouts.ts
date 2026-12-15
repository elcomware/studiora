import { findFirst, templateFor, type DNode, type Doc, type Part, type Template, type OuterRegion } from "./doc";

type LayoutLabel = { name: string; description: string };
export type LayoutCopyLabels = {
  landing: LayoutLabel; editorial: LayoutLabel; sidebar: LayoutLabel; sidebarPart: string; related: string;
};
type Choice = {
  id: string;
  name: string;
  template: Template;
  description?: string;
  current?: boolean;
  suggested?: boolean;
  newPart?: Part;
};

function availableId(base: string, ids: string[]): string {
  const taken = new Set(ids);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

// Preserve only the shared regions this page actually uses, not the first
// similarly named part in the project. An intentionally absent part stays absent.
function pageRegion(doc: Doc, template: Template | undefined, area: "header" | "footer" | OuterRegion): DNode[] {
  const ids = new Set((doc.parts ?? []).filter((part) => part.area === area).map((part) => part.id));
  const visit = (nodes?: DNode[] | null): DNode | undefined => {
    for (const node of nodes ?? []) {
      if (node.type === "part" && ids.has(node.props?.ref ?? "")) return node;
      const found = visit(node.children);
      if (found) return found;
    }
  };
  const ref = visit(template?.nodes);
  return ref ? [structuredClone(ref)] : [];
}

export function pageLayoutChoices(doc: Doc, pageId: string, labels: LayoutCopyLabels): Choice[] {
  const page = doc.pages?.find((item) => item.id === pageId);
  const active = templateFor(doc, page);
  const existing = (doc.templates ?? [])
    .filter((tpl) => !!findFirst(doc, `template:${tpl.id}`, "content"))
    .map((template) => ({ id: `existing:${template.id}`, name: template.name, template, current: template.id === active?.id }));
  if (!page) return existing;

  const make = (id: "landing" | "editorial" | "sidebar", styles: NonNullable<DNode["props"]>,
    title: boolean, newPart?: Part): Choice => {
    const shell = id === "sidebar" && newPart ? { sidebar: { part: newPart.id, side: "right" as const, width: "28%" } } : {};
    const heading: DNode[] = title ? [{ type: "page-title" }] : [];
    return {
      id: `suggested:${id}`,
      name: labels[id].name,
      description: labels[id].description,
      suggested: true,
      newPart,
      template: {
        id,
        name: labels[id].name,
        ...shell,
        nodes: [
          ...pageRegion(doc, active, "before-header"),
          ...pageRegion(doc, active, "header"),
          {
            type: "group", props: { tag: "main", layout: "stack", ...styles },
            children: [...heading, { type: "content" }],
          },
          ...pageRegion(doc, active, "footer"),
          ...pageRegion(doc, active, "after-footer"),
        ],
      },
    };
  };
  const partId = availableId(`rail-${page.id.slice(0, 38)}`, (doc.parts ?? []).map((part) => part.id));
  const sidebar: Part = {
    id: partId, name: labels.sidebarPart, area: "sidebar",
    nodes: [{
      type: "group", props: { layout: "stack", padding: "1rem" },
      children: [
        { type: "heading", props: { text: labels.related, level: "2", fontSize: "1.1rem" } },
        ...(doc.menus?.length ? [{ type: "menu", props: { menu: doc.menus[0].id, orientation: "vertical" } }] : []),
      ],
    }],
  };
  return [
    ...existing,
    make("landing", { gap: "0", padding: "0 1rem" }, false),
    make("editorial", { gap: "1.75rem", padding: "2rem 1.25rem", "padding@desktop": "3rem 1.25rem",
      maxWidth: "46rem", margin: "0 auto" }, true),
    make("sidebar", { gap: "1.5rem", padding: "2rem 1rem", "padding@desktop": "3rem 1.25rem",
      maxWidth: "76rem", margin: "0 auto" }, true, sidebar),
  ];
}

// The same pure function serves Preview and Apply. The result is a fresh
// page-layout copy: no source template, tokens, page content or menu changes.
export function applyPageLayout(doc: Doc, pageId: string, choiceId: string, labels: LayoutCopyLabels): { doc: Doc; id: string } | null {
  const index = doc.pages?.findIndex((page) => page.id === pageId) ?? -1;
  if (index < 0) return null;
  const choice = pageLayoutChoices(doc, pageId, labels).find((candidate) => candidate.id === choiceId);
  if (!choice) return null;
  const id = availableId(`layout-${pageId.slice(0, 40)}`, (doc.templates ?? []).map((template) => template.id));
  const pages = doc.pages!.map((page, i) => i === index ? { ...page, template: id } : page);
  return {
    id,
    doc: {
      ...doc,
      pages,
      templates: [...(doc.templates ?? []), { ...structuredClone(choice.template), id }],
      parts: choice.newPart ? [...(doc.parts ?? []), structuredClone(choice.newPart)] : doc.parts,
    },
  };
}
