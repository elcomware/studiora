import { getNode, insert, parentOf, parsePath, primaryLanguage, type DNode, type Doc, type Page } from "./doc";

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
