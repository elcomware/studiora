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
export function updateCanvas(doc: Document, markup: CanvasMarkup) {
  const template = doc.createElement("template");
  template.innerHTML = markup.body;
  syncChildren(doc.body, template.content);
  if (doc.body.className !== markup.class) doc.body.className = markup.class;
  if (doc.documentElement.lang !== markup.language) doc.documentElement.lang = markup.language;
  setStyle(doc, "canvas-style", markup.css);
  setStyle(doc, "canvas-custom", markup.customCss);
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

function syncChildren(target: Node, source: Node) {
  // Walk the existing nodes in place. Unchanged images/videos/click targets
  // keep identity and playback even while their siblings' text changes.
  let current = target.firstChild;
  for (let fresh = source.firstChild; fresh; fresh = fresh.nextSibling) {
    if (!current) {
      target.appendChild(fresh.cloneNode(true));
      continue;
    }
    const next: ChildNode | null = current.nextSibling;
    if (current.nodeType !== fresh.nodeType || current.nodeName !== fresh.nodeName ||
      (current.nodeType === 1 && (current as Element).namespaceURI !== (fresh as Element).namespaceURI)) {
      target.replaceChild(fresh.cloneNode(true), current);
    } else if (!current.isEqualNode(fresh)) {
      if (current.nodeType === 1) {
        const oldElement = current as Element, newElement = fresh as Element;
        for (const attr of Array.from(oldElement.attributes))
          if (!newElement.hasAttributeNS(attr.namespaceURI, attr.localName)) oldElement.removeAttributeNS(attr.namespaceURI, attr.localName);
        for (const attr of Array.from(newElement.attributes))
          if (oldElement.getAttributeNS(attr.namespaceURI, attr.localName) !== attr.value)
            oldElement.setAttributeNS(attr.namespaceURI, attr.name, attr.value);
        syncChildren(oldElement, newElement);
      } else if (current.nodeValue !== fresh.nodeValue) {
        current.nodeValue = fresh.nodeValue;
      }
    }
    current = next;
  }
  while (current) {
    const next: ChildNode | null = current.nextSibling;
    target.removeChild(current);
    current = next;
  }
}
