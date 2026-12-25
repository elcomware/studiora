// The style some words may carry inside a text: a colour, a font, a size (each
// a token of the design) and a weight. The stored form is
// <span data-color data-font data-size data-weight>, in that order.

export type WordStyle = { font?: string; size?: string; weight?: string };
export type WordToken = { slug: string; name: string; value: string };
export type WordTokens = { colours: WordToken[]; fonts: WordToken[]; sizes: WordToken[] };

const slug = /^[a-z0-9][a-z0-9-]*$/;
const allowed = { color: slug, font: slug, size: slug, weight: /^[1-9]00$/ } as const;
type Key = keyof typeof allowed;
const keys = Object.keys(allowed) as Key[];

/** The attributes a span keeps, or "" when it styles nothing. */
export const wordAttributes = (span: HTMLElement) => keys
  .filter((key) => allowed[key].test(span.dataset[key] ?? ""))
  .map((key) => ` data-${key}="${span.dataset[key]}"`).join("");

/** The canvas shows published markup, whose spans carry classes instead. */
export function adoptWordStyles(root: ParentNode) {
  for (const span of Array.from(root.querySelectorAll<HTMLElement>("span[class], span[style]"))) {
    for (const name of Array.from(span.classList)) {
      const match = /^has-(.+)-(font-family|font-size|color)$/.exec(name);
      if (!match || name === "has-inline-color") continue;
      span.dataset[match[2] === "color" ? "color" : match[2] === "font-size" ? "size" : "font"] = match[1];
    }
    if (allowed.weight.test(span.style.fontWeight)) span.dataset.weight = span.style.fontWeight;
  }
}

/** Shows the styles while a text is being written; nothing here is stored. */
export function paintWords(root: ParentNode, tokens: WordTokens) {
  const value = (list: WordToken[], wanted?: string) => list.find((token) => token.slug === wanted)?.value ?? "";
  for (const span of Array.from(root.querySelectorAll<HTMLElement>("span"))) {
    if (!wordAttributes(span)) continue;
    span.style.color = value(tokens.colours, span.dataset.color);
    span.style.fontFamily = value(tokens.fonts, span.dataset.font);
    span.style.fontSize = value(tokens.sizes, span.dataset.size);
    span.style.fontWeight = span.dataset.weight ?? "";
  }
}

/** Bold on words that are already bold, as in most headings, makes the browser
 * write a plain weight. Keep it as a weight the design can store. */
export function keepPlainWeight(doc: Document) {
  const root = doc.getSelection()?.anchorNode?.parentElement?.closest("[contenteditable]");
  for (const span of Array.from(root?.querySelectorAll<HTMLElement>("span") ?? [])) {
    if (span.style.fontWeight === "normal") span.dataset.weight = "400";
    else if (!span.style.fontWeight) delete span.dataset.weight;
  }
}

const forget = (span: HTMLElement, gone: readonly Key[]) => {
  for (const key of gone) delete span.dataset[key];
  // Classes and styles of the published form would keep the old look.
  span.removeAttribute("class");
  span.removeAttribute("style");
};

/** Wraps the selected words. A new value replaces the same kind inside them. */
export function styleWords(doc: Document, style: WordStyle & { color?: string }) {
  const selection = doc.getSelection();
  const chosen = keys.filter((key) => style[key]);
  if (!selection?.rangeCount || selection.isCollapsed || !chosen.length) return;
  const range = selection.getRangeAt(0);
  const span = doc.createElement("span");
  span.appendChild(range.extractContents());
  if (!span.textContent) return;
  for (const inner of Array.from(span.querySelectorAll<HTMLElement>("span"))) forget(inner, chosen);
  for (const key of chosen) span.dataset[key] = style[key];
  range.insertNode(span);
  selection.removeAllRanges();
  const words = doc.createRange();
  words.selectNodeContents(span);
  selection.addRange(words);
}

/** Clears font, size and weight from every styled run the selection touches. */
export function clearWordStyle(root: HTMLElement) {
  const selection = root.ownerDocument.getSelection();
  if (!selection?.rangeCount) return;
  const range = selection.getRangeAt(0);
  for (const span of Array.from(root.querySelectorAll<HTMLElement>("span")))
    if (range.intersectsNode(span)) forget(span, ["font", "size", "weight"]);
}
