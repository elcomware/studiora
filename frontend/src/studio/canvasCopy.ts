import { getNode, setDescription, setProp, setSiteTitle, updatePage, type Doc, type MenuItem } from "./doc";
import { itemAt, updateItem } from "./menus";
import { richTypes } from "./richtext";
import { readWord, writeWord } from "./translations";

// Every authored text on the canvas can be written where it stands. The
// compiler names what the words belong to (see html/writable.go); this module
// reads and writes that place in the design.

export type Words = { text: string; rich: string };
export type CanvasCopy = Words & {
  // rich text keeps formatting and line breaks; a plain text is one line.
  formatted: boolean;
  required: boolean;
};

const marked = "[data-studiora-text], [data-studiora-list-copy], [data-studiora-label-copy]";
const own = "h1[data-studiora],h2[data-studiora],h3[data-studiora],h4[data-studiora],h5[data-studiora],h6[data-studiora],p[data-studiora]";
const plainTypes = new Set(["button", "description-item", "tab", "choice", "choice-option", "form", "form-field"]);
const optional = new Set(["caption", "cite", "richItemBadge", "richItemSummary", "fieldHelp"]);

const fieldOf = (el: Element) => el.getAttribute("data-studiora-text") ?? "text";
const owner = (el: Element) => el.closest("[data-studiora]");

/** The text under a point, or the main text of the element at a path. */
export function copyElement(host: Element, hit?: Element | null): { element: HTMLElement; field: string } | null {
  const near = hit?.closest<HTMLElement>(`${marked}, ${own}`);
  let element = near && owner(near) === host ? near : null;
  // A heading with an icon keeps its words in a child of its own.
  const inner = [...host.querySelectorAll<HTMLElement>(marked)].filter((el) => owner(el) === host);
  if (element === host && !host.matches(marked)) element = inner.find((el) => fieldOf(el) === "text") ?? element;
  // The arrow and padding of a link belong to its words.
  const link = !element && hit?.closest("a, button, summary, li");
  const words = link ? inner.filter((el) => link.contains(el)) : [];
  if (words.length === 1) element = words[0];
  const label = inner.length === 1 && inner[0].hasAttribute("data-studiora-label-copy");
  if (!element && label) element = inner[0];
  if (!element && !hit) element = host.matches(`${marked}, ${own}`) && !inner.length ? host as HTMLElement : inner[0] ?? null;
  return element && { element, field: fieldOf(element) };
}

const menuPlace = (field: string) => {
  const match = /^menu:([^/]+)((?:\/\d+)+):(.+)$/.exec(field);
  return match && { id: match[1], path: match[2].slice(1).split("/").map(Number), key: match[3] };
};

/** With a language, the words the page shows in it: the original ones until
 * they are translated. */
export function readCopy(doc: Doc, pageId: string, path: string, field: string, language = ""): CanvasCopy | undefined {
  if (language) {
    const original = readCopy(doc, pageId, path, field), word = original && readWord(doc, pageId, path, field, language);
    return word && { ...original, ...(word.text && { text: word.text, rich: word.rich }) };
  }
  const plain = (text: string | undefined, required = true): CanvasCopy => ({ text: text ?? "", rich: "", formatted: false, required });
  if (field === "site:title") return plain(doc.meta.name);
  if (field === "site:tagline") return plain(doc.meta.description);
  if (field === "page:title") {
    const page = doc.pages?.find((item) => item.id === pageId);
    return page && plain(page.title);
  }
  const place = menuPlace(field);
  if (place) {
    const menu = doc.menus?.find((item) => item.id === place.id);
    const item = menu && itemAt(menu, place.path);
    if (!item) return undefined;
    const [key, part] = place.key.split(".");
    const value = part ? item.panel?.[part as "title"] : item[key as "label"];
    return plain(value, key === "label");
  }
  const node = getNode(doc, path);
  if (!node || field.includes(":")) return undefined;
  if (field !== "text") return plain(node.props?.[field], !optional.has(field));
  if (richTypes.has(node.type)) return {
    text: node.props?.text ?? "", rich: node.props?.rich ?? "", formatted: true,
    required: ["heading", "list-item", "quote"].includes(node.type),
  };
  return plainTypes.has(node.type) ? plain(node.props?.text) : undefined;
}

export function writeCopy(doc: Doc, pageId: string, path: string, field: string, words: Words, language = ""): Doc {
  const before = readCopy(doc, pageId, path, field, language);
  if (!before) return doc;
  if (language) {
    const next = before.formatted ? words : { text: words.text.replace(/\s+/g, " ").trim(), rich: "" };
    return next.text === before.text && next.rich === before.rich ? doc : writeWord(doc, pageId, path, field, language, next);
  }
  if (before.formatted) return before.text === words.text && before.rich === words.rich ? doc
    : setProp(setProp(doc, path, "text", words.text), path, "rich", words.rich);
  const text = words.text.replace(/\s+/g, " ").trim();
  if (text === before.text || (before.required && !text)) return doc;
  if (field === "site:title") return setSiteTitle(doc, text);
  if (field === "site:tagline") return setDescription(doc, text);
  if (field === "page:title") return updatePage(doc, pageId, { title: text });
  const place = menuPlace(field);
  if (!place) return setProp(doc, path, field, text);
  const [key, part] = place.key.split(".");
  const menu = doc.menus!.find((item) => item.id === place.id)!;
  const patch: Partial<MenuItem> = part
    ? { panel: { ...itemAt(menu, place.path)!.panel, [part]: text || undefined } }
    : { [key]: text || undefined };
  return updateItem(doc, place.id, place.path, patch);
}
