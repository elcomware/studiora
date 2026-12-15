import { canMoveTo, type Doc, type MovePosition } from "./doc";

type Revision = { design: Doc; view: string };
type Draft = Revision & { source: string };
const mime = "application/x-studiora-element";

function sameRevision(a: Revision, b: Revision | undefined) {
  return a.design === b?.design && a.view === b.view;
}

export function dragTargetFraction(
  point: Pick<DragEvent, "clientX" | "clientY">,
  rect: Pick<DOMRect, "left" | "top" | "width" | "height">,
  inline: boolean,
  reverse: boolean,
) {
  const fraction = inline ? (point.clientX - rect.left) / (rect.width || 1) :
    (point.clientY - rect.top) / (rect.height || 1);
  return reverse ? 1 - fraction : fraction;
}

// Canvas nodes can be horizontal siblings; Outline rows are always vertical.
function hitBox(element: Element) {
  const item = element.matches?.(".buttons > .button") ? element.parentElement! : element;
  const view = item.ownerDocument?.defaultView;
  const parent = item.hasAttribute?.("data-studiora") || item !== element ? item.parentElement : null;
  const style = parent && view?.getComputedStyle(parent);
  const inline = !!style && ["flex", "inline-flex"].includes(style.display) && style.flexDirection.startsWith("row");
  const reverse = inline && ((style.direction === "rtl") !== (style.flexDirection === "row-reverse"));
  return { item, inline, reverse };
}

/** Only in-app drag handles can start a move; payloads never supply a path. */
export function createDragMove(
  read: () => Revision | undefined,
  move: (source: string, target: string, position: MovePosition, expected: Revision) => void,
  invalid: () => void,
) {
  let draft: Draft | undefined;
  let highlight: Element | undefined;
  function clearTarget() {
    highlight?.removeAttribute("data-move-target");
    highlight?.removeAttribute("data-move-axis");
    highlight = undefined;
  }
  function end() {
    clearTarget();
    draft = undefined;
  }
  function position(point: Pick<DragEvent, "clientX" | "clientY">, target: string, element: Element): { place: MovePosition; axis: string } | undefined {
    if (!draft || !sameRevision(draft, read())) return;
    const { item, inline, reverse } = hitBox(element);
    const relative = dragTargetFraction(point, item.getBoundingClientRect(), inline, reverse);
    const inside = canMoveTo(draft.design, draft.source, target, "inside");
    const place = relative < (inside ? 0.25 : 0.5) ? "before" : relative > (inside ? 0.75 : 0.5) ? "after" : "inside";
    return canMoveTo(draft.design, draft.source, target, place) ? {
      place,
      axis: inline ? reverse ? "inline-reverse" : "inline" : "block",
    } : undefined;
  }
  return {
    begin(event: DragEvent, source: string, displayed?: Doc) {
      end();
      const now = read();
      if (!now || !event.dataTransfer || (displayed && now.design !== displayed)) {
        event.preventDefault();
        if (displayed) invalid();
        return;
      }
      draft = { ...now, source };
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData(mime, "move");
    },
    end,
    clearTarget,
    hover(event: DragEvent, target: string, element: Element, point: Pick<DragEvent, "clientX" | "clientY"> = event) {
      if (!draft) return;
      event.preventDefault();
      const dest = position(point, target, element);
      if (event.dataTransfer) event.dataTransfer.dropEffect = dest ? "move" : "none";
      if (highlight !== element || !dest) clearTarget();
      if (dest && (highlight !== element || element.getAttribute("data-move-target") !== dest.place ||
          element.getAttribute("data-move-axis") !== dest.axis)) {
        element.setAttribute("data-move-target", dest.place);
        element.setAttribute("data-move-axis", dest.axis);
        highlight = element;
      }
    },
    drop(event: DragEvent, target: string, element: Element, point: Pick<DragEvent, "clientX" | "clientY"> = event) {
      event.preventDefault();
      if (!draft) return;
      const source = draft;
      const dest = position(point, target, element);
      end();
      if (!dest) return invalid();
      move(source.source, target, dest.place, source);
    },
  };
}
export type DragMove = ReturnType<typeof createDragMove>;
