// What a click on the canvas means. A card's link is often stretched over the
// whole card, and a tall heading can reach over the line above it. Visitors
// should hit those; an author who points at words means the words.

const inside = (rect: { left: number; top: number; right: number; bottom: number }, x: number, y: number) =>
  x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

function hasWordsAt(element: Element, x: number, y: number) {
  for (const node of Array.from(element.childNodes)) {
    if (node.nodeType !== 3 || !node.nodeValue?.trim()) continue;
    const range = element.ownerDocument.createRange();
    range.selectNodeContents(node);
    if (Array.from(range.getClientRects()).some((rect) => inside(rect, x, y))) return true;
  }
  return false;
}

// Words behind a picture or a filled box are not what the author sees.
function hides(element: Element, x: number, y: number) {
  if (!inside(element.getBoundingClientRect(), x, y)) return false; // only its stretched ::after is here
  if (element.matches("img, video, iframe, canvas, svg, svg *")) return true;
  const style = element.ownerDocument.defaultView!.getComputedStyle(element);
  return style.backgroundImage !== "none" || !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor);
}

export function canvasHit(doc: Document, x: number, y: number): Element | null {
  const stack = doc.elementsFromPoint(x, y);
  for (const element of stack) {
    if (hasWordsAt(element, x, y)) return element;
    if (hides(element, x, y)) break;
  }
  return stack[0] ?? null;
}
