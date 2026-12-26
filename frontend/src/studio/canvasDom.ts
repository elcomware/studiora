export type CanvasMarkup = {
  body: string;
  css: string;
  customCss: string;
  class: string;
  language: string;
  direction: string;
};

// Reconcile compiler output within the restricted iframe. A template parses
// it inertly; the iframe's independent CSP and sandbox remain in force.
export function updateCanvas(doc: Document, markup: CanvasMarkup, editing = false) {
  const template = doc.createElement("template");
  template.innerHTML = markup.body;
  // Keep children selectable while authoring. The saved markup and
  // read-only canvas still honor the disclosure’s authored default.
  if (editing) template.content.querySelectorAll("details[data-studiora]:not([open])").forEach(el => {
    el.setAttribute("open", "");
    el.setAttribute("data-studiora-shut", "");
  });
  const retainMedia = !!doc.body.querySelector(mediaSelector) && !!template.content.querySelector(mediaSelector);
  syncChildren(doc.body, template.content, retainMedia);
  if (doc.body.className !== markup.class) doc.body.className = markup.class;
  if (doc.documentElement.lang !== markup.language) doc.documentElement.lang = markup.language;
  setStyle(doc, "canvas-style", markup.css);
  setStyle(doc, "canvas-custom", markup.customCss);
}

/** An expandable section that starts closed would hide what is under it when it,
 * or the content it opens, floats over the page, so it opens only while it, or something in it, is selected. */
export function settleDisclosures(doc: Document, selected: string) {
  const chosen = selected ? doc.querySelector(`[data-studiora="${CSS.escape(selected)}"]`) : null;
  doc.querySelectorAll("details[data-studiora-shut]").forEach((el) => {
    el.toggleAttribute("open", el.contains(chosen) || !(floats(el) || Array.from(el.children).some(lifted)));
  });
}

// The tab each group shows, kept while the person works elsewhere on the page.
const shownTabs = new WeakMap<Document, Map<string, string>>();
const pathOf = (el?: Element | null) => el?.getAttribute("data-studiora") ?? "";

/** Shows the tab that holds the selection, or the one last shown. */
export function settleTabs(doc: Document, selected: string) {
  const shown = shownTabs.get(doc) ?? new Map<string, string>();
  shownTabs.set(doc, shown);
  doc.querySelectorAll(".studiora-tabs[data-studiora]").forEach((group) => {
    const panels = Array.from(group.children).filter((el) => el.matches(".studiora-tab"));
    const chosen = panels.find((el) => selected === pathOf(el) || selected.startsWith(`${pathOf(el)}/`));
    if (chosen) shown.set(pathOf(group), pathOf(chosen));
    const open = pathOf(panels.find((el) => pathOf(el) === shown.get(pathOf(group))));
    if (!open) return;
    for (const el of panels) el.toggleAttribute("hidden", pathOf(el) !== open);
    group.querySelectorAll(":scope > .studiora-tab-list > *").forEach((el) => el.setAttribute("aria-selected", String(pathOf(el) === open)));
  });
}

const lifted = (el: Element) => /^(absolute|fixed)$/.test(el.ownerDocument.defaultView?.getComputedStyle(el).position ?? "");

function floats(el: Element | null): boolean {
  for (; el; el = el.parentElement) if (lifted(el)) return true;
  return false;
}

function setStyle(doc: Document, id: string, text: string) {
  let style = doc.head.querySelector<HTMLStyleElement>(`style[data-${id}]`);
  if (!style) {
    style = doc.createElement("style");
    style.setAttribute(`data-${id}`, "");
    doc.head.insertBefore(style, doc.head.querySelector("[data-canvas-overlay]"));
  }
  if (style.textContent !== text) style.textContent = text;
}

const mediaSelector = "video[src], audio[src]";

// Edit paths are positional. Source URLs, when unambiguous among siblings,
// let a retained clip survive an insertion without moving the clip itself.
function mediaKey(node: ChildNode) {
  if (node.nodeType !== 1) return "";
  const element = node as Element;
  const media = element.matches(mediaSelector) ? [element] : Array.from(element.querySelectorAll(mediaSelector));
  return media.length ? JSON.stringify([element.localName, ...media.map((m) => [m.localName, m.getAttribute("src")])]) : "";
}

function uniqueMedia(parent: Node) {
  const result = new Map<string, ChildNode | null>();
  for (let child = parent.firstChild; child; child = child.nextSibling) {
    const key = mediaKey(child);
    if (key) result.set(key, result.has(key) ? null : child);
  }
  return result;
}

function syncChildren(target: Node, source: Node, retainMedia: boolean) {
  const retained = new Map<ChildNode, ChildNode>();
  const stillNeeded = new Set<ChildNode>();
  if (retainMedia) {
    const previous = uniqueMedia(target);
    for (const [key, fresh] of uniqueMedia(source)) {
      const node = previous.get(key);
      if (fresh && node) {
        retained.set(fresh, node);
        stillNeeded.add(node);
      }
    }
  }

  let current = target.firstChild;
  for (let fresh = source.firstChild; fresh; fresh = fresh.nextSibling) {
    const media = retained.get(fresh);
    if (media && media !== current) {
      // Deleting siblings before a retained clip doesn't disturb playback.
      while (current && current !== media && !stillNeeded.has(current)) {
        // Stop at any other retained clip so it can be matched later.
        const following = current.nextSibling;
        target.removeChild(current);
        current = following;
      }
      if (media !== current) {
        const parent = target as Node & { moveBefore?: (n: Node, before: Node | null) => void };
        if (parent.moveBefore) parent.moveBefore(media, current);
        else parent.insertBefore(media, current);
      }
      current = media;
    } else if (!media && current && stillNeeded.has(current)) {
      // Insert new content before the preserved node instead of replacing it.
      target.insertBefore(fresh.cloneNode(true), current);
      continue;
    }
    if (!current) {
      target.appendChild(fresh.cloneNode(true));
      continue;
    }
    const next: ChildNode | null = current.nextSibling;
    syncNode(target, current, fresh, retainMedia);
    stillNeeded.delete(current);
    current = next;
  }
  while (current) {
    const next: ChildNode | null = current.nextSibling;
    target.removeChild(current);
    current = next;
  }
}

function syncNode(parent: Node, current: ChildNode, fresh: ChildNode, retainMedia: boolean) {
  // Compiler responses can arrive mid-keystroke. The live selection and
  // browser undo stack belong to this exact editor, not the incoming markup.
  if (current.nodeType === 1 && fresh.nodeType === 1 && current.nodeName === fresh.nodeName &&
    (current as Element).hasAttribute("data-canvas-writing") &&
    (current as Element).getAttribute("data-studiora") === (fresh as Element).getAttribute("data-studiora")) return;
  if (current.nodeType !== fresh.nodeType || current.nodeName !== fresh.nodeName ||
    (current.nodeType === 1 && (current as Element).namespaceURI !== (fresh as Element).namespaceURI)) {
    parent.replaceChild(fresh.cloneNode(true), current);
  } else if (!current.isEqualNode(fresh)) {
    if (current.nodeType === 1) {
      const oldElement = current as Element, newElement = fresh as Element;
      for (const attr of Array.from(oldElement.attributes))
        if (!newElement.hasAttributeNS(attr.namespaceURI, attr.localName)) oldElement.removeAttributeNS(attr.namespaceURI, attr.localName);
      for (const attr of Array.from(newElement.attributes))
        if (oldElement.getAttributeNS(attr.namespaceURI, attr.localName) !== attr.value)
          oldElement.setAttributeNS(attr.namespaceURI, attr.name, attr.value);
      syncChildren(oldElement, newElement, retainMedia);
    } else if (current.nodeValue !== fresh.nodeValue) {
      current.nodeValue = fresh.nodeValue;
    }
  }
}
