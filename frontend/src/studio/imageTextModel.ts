import { getNode, insert, parentOf, parsePath, primaryLanguage, updateNode, type DNode, type Doc, type Page } from "./doc";

export const imageTextModes = ["left", "right", "top", "bottom", "behind", "overlap", "wrap"] as const;
export type ImageTextMode = (typeof imageTextModes)[number];
export const imageTextShares = [30, 40, 50, 60, 70] as const;

export function imageTextMode(value: string | undefined): ImageTextMode | undefined {
  return imageTextModes.find((mode) => mode === value);
}

export function imageTextShare(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 30 && n <= 70 ? n : 50;
}

export function imageTextSelection(doc: Doc, anchor: string) {
  for (let path = anchor; path.includes("/"); path = parentOf(path)) {
    const node = getNode(doc, path);
    const mode = node?.type === "group" ? imageTextMode(node.props?.imageTextLayout) : undefined;
    if (mode) return { path, mode, share: imageTextShare(node?.props?.imageTextShare) };
  }
  return undefined;
}

function side(node: DNode): "left" | "right" | undefined {
  const value = node.props?.imageTextLayout;
  if (node.type !== "group" || (value !== "left" && value !== "right")) return;
  if (node.children?.length !== 2 ||
      node.children[0].type !== "group" || node.children[0].props?.imageTextRole !== "media" ||
      node.children[1].type !== "group" || node.children[1].props?.imageTextRole !== "copy") return;
  return value;
}

function planImageTextRun(doc: Doc, anchor: string) {
  const selection = imageTextSelection(doc, anchor);
  if (!selection) return;
  const path = parsePath(selection.path);
  if (path?.scope !== "page" || !path.indexes.length) return;
  const page = doc.pages?.find(item => item.id === path.id);
  if (!page) return;
  const nested = path.indexes.length > 1;
  const parent = parentOf(selection.path);
  const siblings = nested ? getNode(doc, parent)?.children : page.nodes;
  if (!siblings) return;

  let first = path.indexes[path.indexes.length - 1];
  let end = first + 1;
  if (!siblings[first] || !side(siblings[first])) return;
  while (first > 0 && side(siblings[first - 1])) first--;
  while (end < siblings.length && side(siblings[end])) end++;
  if (end - first < 2) return;

  const initial = side(siblings[first])!;
  const opposite = initial === "left" ? "right" : "left";
  const intended = (i: number) => (i - first) % 2 ? opposite : initial;
  const needsChange = siblings.slice(first, end).some((node, index) => side(node) !== intended(first + index));
  return { page, parent, nested, siblings, first, end, intended, needsChange };
}

export function imageTextRun(doc: Doc, anchor: string) {
  const run = planImageTextRun(doc, anchor);
  return run ? { count: run.end - run.first, needsChange: run.needsChange } : undefined;
}

// Apply once to the contiguous sibling run. Only differing layout props
// are edited; text, media, slots, links, and sibling order are preserved.
export function alternateImageTextRun(doc: Doc, anchor: string): Doc {
  const run = planImageTextRun(doc, anchor);
  if (!run?.needsChange) return doc;
  const nodes = run.siblings.map((node, i) =>
    i < run.first || i >= run.end || side(node) === run.intended(i)
      ? node : { ...node, props: { ...node.props, imageTextLayout: run.intended(i) } });
  if (run.nested) return updateNode(doc, run.parent, node => ({ ...node, children: nodes }));
  if (!doc.pages) return doc;
  return { ...doc, pages: doc.pages.map(page => page === run.page ? { ...page, nodes } : page) };
}

export function makeImageText(fr: boolean): DNode {
  return {
    type: "group", props: { tag: "section", imageTextLayout: "left" },
    children: [
      { type: "group", props: { imageTextRole: "media" }, children: [{ type: "image" }] },
      { type: "group", props: { imageTextRole: "copy" }, children: [
        { type: "heading", props: { level: "2", text: fr ? "Votre titre ici" : "Your headline here" } },
        { type: "paragraph", props: {
          text: fr ? "Présentez cette idée, puis ajoutez une image et un lien vers la suite."
            : "Introduce this idea, then add a picture and a link to what comes next.",
        } },
        { type: "button", props: { text: fr ? "En savoir plus" : "Learn more", url: "#" } },
      ] },
    ],
  };
}

// Components start as independent page sections. Inserting the next one
// never nests it inside the media or copy of a selected composition.
export function insertImageText(doc: Doc, page: Page, selected: string) {
  const p = parsePath(selected);
  const target = `page:${page.id}`;
  const after = p?.scope === "page" && p.id === page.id && p.indexes.length ? p.indexes[0] + 1 : undefined;
  return insert(doc, target, makeImageText(/^fr(?:-|$)/i.test(page.language || primaryLanguage(doc))), after);
}
