import { useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { resizeBox, type BoxFrame, type BoxGrip, type BoxResize } from "./boxResizeGeometry";
import "./box-resize-handles.css";

const grips: readonly BoxGrip[] = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];
const names = {
  en: { n: "Top edge", ne: "Top right corner", e: "Right edge", se: "Bottom right corner", s: "Bottom edge", sw: "Bottom left corner", w: "Left edge", nw: "Top left corner" },
  fr: { n: "Bord supérieur", ne: "Coin supérieur droit", e: "Bord droit", se: "Coin inférieur droit", s: "Bord inférieur", sw: "Coin inférieur gauche", w: "Bord gauche", nw: "Coin supérieur gauche" },
} as const;
const css = { boxWidth: "width", boxHeight: "height", marginLeft: "margin-left", marginRight: "margin-right", marginTop: "margin-top" } as const;
const emptyMin = "--studiora-editor-empty-min-block";
const numeric = (v: string, fallback = 0) => Number.isFinite(parseFloat(v)) ? parseFloat(v) : fallback;

function snapshot(el: HTMLElement) {
  const hadStyle = el.hasAttribute("style");
  const saved = [...Object.values(css), emptyMin].map(name => [name, el.style.getPropertyValue(name), el.style.getPropertyPriority(name)] as const);
  return () => {
    for (const [name, value, priority] of saved) {
      if (value) el.style.setProperty(name, value, priority);
      else el.style.removeProperty(name);
    }
    if (!hadStyle && !el.style.length) el.removeAttribute("style");
  };
}

function isHorizontalFlow(parentStyle: CSSStyleDeclaration) {
  return parentStyle.writingMode === "horizontal-tb" && !parentStyle.display.includes("grid") &&
    (!parentStyle.display.includes("flex") || parentStyle.flexDirection === "column" &&
      ["normal", "stretch", "start", "flex-start"].includes(parentStyle.alignItems));
}

function plan(node: HTMLElement, scale: number): { original: DOMRect; dimensions: BoxFrame } | undefined {
  const view = node.ownerDocument.defaultView, parent = node.parentElement;
  if (!view || !parent) return;
  const p = view.getComputedStyle(parent), n = view.getComputedStyle(node);
  if (!isHorizontalFlow(p) || n.position !== "static" || n.transform !== "none" || n.boxSizing !== "border-box" ||
      !["auto", "normal", "stretch", "start", "flex-start"].includes(n.alignSelf)) return;
  const original = node.getBoundingClientRect();
  if (original.width < 16 || original.height < 10) return;
  const bounds = parent.getBoundingClientRect(), rtl = p.direction === "rtl";
  const marginLeft = numeric(n.marginLeft), marginRight = numeric(n.marginRight);
  const room = rtl
    ? original.right - bounds.left - numeric(p.paddingLeft) - numeric(p.borderLeftWidth) - Math.max(0, marginLeft)
    : bounds.right - original.left - numeric(p.paddingRight) - numeric(p.borderRightWidth) - Math.max(0, marginRight);
  const minW = numeric(n.minWidth), minH = numeric(n.minHeight);
  const maxW = numeric(n.maxWidth, 4096), maxH = numeric(n.maxHeight, 4096);
  const previous = node.previousElementSibling;
  const prev = previous && view.getComputedStyle(previous);
  // In a block flow, the larger of these neighboring positive margins
  // sets the actual gap. Growing north must not trespass into that gap.
  const collapsedFloor = !p.display.includes("flex") && previous && prev && prev.position === "static" &&
    previous.getBoundingClientRect().height > 0 && numeric(n.marginTop) >= 0 && numeric(prev.marginBottom) >= 0
    ? numeric(prev.marginBottom) : undefined;
  const marginTop = Math.max(numeric(n.marginTop), collapsedFloor ?? 0);
  const pinTop = p.display.includes("flex") && p.flexDirection === "column" || collapsedFloor !== undefined ||
    parent.firstElementChild === node && (p.display === "flow-root" || numeric(p.paddingTop) + numeric(p.borderTopWidth) > 0);
  return { original, dimensions: {
    width: original.width, height: original.height, minWidth: Math.max(24, minW), minHeight: Math.max(24, minH),
    maxWidth: Math.min(4096, maxW, room), maxHeight: Math.min(4096, maxH),
    marginLeft, marginRight, marginTop, minMarginTop: collapsedFloor, scale, pinLeft: true, pinTop, rtl,
  } };
}

function fitContent(node: HTMLElement, frame: BoxFrame) {
  const restore = snapshot(node);
  node.style.setProperty(emptyMin, "0px");
  node.style.setProperty("height", "auto");
  const view = node.ownerDocument.defaultView!;
  const computed = view.getComputedStyle(node);
  const border = numeric(computed.borderTopWidth) + numeric(computed.borderBottomWidth);
  const natural = Math.max(node.getBoundingClientRect().height, node.scrollHeight + border);
  restore();
  frame.minHeight = Math.min(frame.height, Math.max(frame.minHeight, natural));
}

function draw(node: HTMLElement, patch: BoxResize) {
  if (patch.boxHeight) node.style.setProperty(emptyMin, "0px");
  for (const key of Object.keys(patch) as (keyof BoxResize)[]) node.style.setProperty(css[key], patch[key]!);
}

type Gesture = {
  grip: BoxGrip; node: HTMLElement; button: HTMLButtonElement; pointerId: number;
  x: number; y: number; frame: BoxFrame; original: DOMRect; patch: BoxResize; restore: () => void;
};

export default function BoxResizeHandles({ doc, path, scale, fresh, start, preview, commit }: {
  doc: Document; path: string; scale: number;
  fresh: () => boolean; start: () => void; preview: (patch?: BoxResize) => void; commit: (patch: BoxResize) => void;
}) {
  const { locale, number } = useText();
  const french = locale === "fr";
  const target = useRef<HTMLElement>();
  const drag = useRef<Gesture>();
  const current = useRef({ fresh, start, preview, commit });
  current.current = { fresh, start, preview, commit };
  const [place, setPlace] = useState<{ rect: DOMRect; top: boolean }>();
  const [active, setActive] = useState<BoxGrip>();
  const queue = useRef<() => void>();

  const finish = (apply: boolean) => {
    const d = drag.current;
    if (!d) return;
    drag.current = undefined;
    const valid = d.node.isConnected && current.current.fresh();
    d.restore();
    if (d.button.hasPointerCapture(d.pointerId)) d.button.releasePointerCapture(d.pointerId);
    current.current.preview();
    setActive(undefined);
    if (apply && valid && Object.keys(d.patch).length) current.current.commit(d.patch);
    queue.current?.();
  };

  useLayoutEffect(() => {
    const win = doc.defaultView;
    if (!win) return;
    let frame = 0;
    const ro = new ResizeObserver(enqueue);
    function refresh() {
      frame = 0;
      const next = current.current.fresh() ? doc.querySelector<HTMLElement>(`[data-studiora="${CSS.escape(path)}"]`) ?? undefined : undefined;
      if (next !== target.current) {
        if (drag.current) finish(false);
        target.current = next;
        ro.disconnect();
        ro.observe(doc.documentElement);
        if (next) {
          ro.observe(next);
          if (next.parentElement) ro.observe(next.parentElement);
        }
      }
      const f = next && plan(next, scale);
      setPlace(f ? { rect: f.original, top: f.dimensions.pinTop } : undefined);
    }
    function enqueue() { if (!frame) frame = requestAnimationFrame(refresh); }
    function cancel() { finish(false); enqueue(); }
    const mutations = new MutationObserver(enqueue);
    mutations.observe(doc.body, { subtree: true, childList: true });
    mutations.observe(doc.documentElement, { attributes: true, attributeFilter: ["dir"] });
    queue.current = enqueue;
    win.addEventListener("scroll", enqueue, { passive: true });
    win.addEventListener("resize", cancel);
    window.addEventListener("blur", cancel);
    refresh();
    return () => {
      queue.current = undefined;
      finish(false);
      if (frame) cancelAnimationFrame(frame);
      ro.disconnect();
      mutations.disconnect();
      win.removeEventListener("scroll", enqueue);
      win.removeEventListener("resize", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [doc, path, scale]);

  if (!place) return null;
  const { rect, top } = place;
  const vw = doc.documentElement.clientWidth * scale, vh = doc.documentElement.clientHeight * scale;
  function applyPreview(d: Gesture, dx: number, dy: number) {
    d.restore();
    const patch = resizeBox(d.frame, d.grip, dx, dy);
    const overflow = d.node.scrollHeight - d.node.clientHeight;
    draw(d.node, patch);
    const actual = d.node.getBoundingClientRect();
    // Custom CSS, flex constraints, or a collapsed margin may win. Never
    // save an edit with different geometry than the grip promises.
    const agrees = (!patch.boxWidth || Math.abs(actual.width - numeric(patch.boxWidth)) <= 2) &&
      (!patch.boxHeight || Math.abs(actual.height - numeric(patch.boxHeight)) <= 2) &&
      (!patch.boxWidth || Math.abs(d.grip.includes("w") ? actual.right - d.original.right : actual.left - d.original.left) <= 2) &&
      (!patch.boxHeight || Math.abs(patch.marginTop ? actual.bottom - d.original.bottom : actual.top - d.original.top) <= 2) &&
      d.node.scrollHeight - d.node.clientHeight <= overflow + 2;
    if (!agrees) d.restore();
    d.patch = agrees ? patch : {};
    current.current.preview(d.patch);
    queue.current?.();
  }

  return <>
    {grips.map(grip => {
      if (grip.includes("n") && !top) return null;
      // The existing insertion button owns the middle of a top-level
      // section boundary. Keep its hit area and the resize grip distinct.
      const verticalEdge = grip === "n" || grip === "s";
      const offset = verticalEdge && /^page:[^/]+\/\d+$/.test(path) ? Math.min(30, rect.width * scale / 4) : 0;
      const x = (grip.includes("w") ? rect.left : grip.includes("e") ? rect.right : rect.left + rect.width / 2) * scale + offset;
      const y = (grip.includes("n") ? rect.top : grip.includes("s") ? rect.bottom : rect.top + rect.height / 2) * scale;
      if (active !== grip && (x < 0 || y < 0 || x > vw || y > vh)) return null;
      const label = `${french ? "Redimensionner" : "Resize"}: ${names[french ? "fr" : "en"][grip]}`;
      return <button key={grip} type="button" aria-label={label} title={label} className="box-resize-grip"
        aria-description={french ? "Utilisez les flèches pour redimensionner ou Maj pour un pas plus grand." : "Use the arrow keys to resize. Hold Shift for a larger step."}
        data-box-resize={grip} data-resizing={active === grip || undefined}
        style={{ left: Math.max(8, Math.min(vw - 8, x)), top: Math.max(8, Math.min(vh - 8, y)) }}
        onPointerDown={event => {
          const node = target.current, button = event.currentTarget;
          if (!node || event.button !== 0 || drag.current || !current.current.fresh()) return;
          const f = plan(node, scale);
          if (!f) return;
          if (/[ns]/.test(grip)) fitContent(node, f.dimensions);
          event.preventDefault();
          button.focus({ preventScroll: true });
          button.setPointerCapture(event.pointerId);
          drag.current = { grip, node, button, pointerId: event.pointerId, x: event.clientX, y: event.clientY,
            frame: f.dimensions, original: f.original, patch: {}, restore: snapshot(node) };
          setActive(grip);
          current.current.start();
        }}
        onPointerMove={event => {
          const d = drag.current;
          if (d?.pointerId !== event.pointerId) return;
          if (!current.current.fresh() || !d.node.isConnected) { finish(false); return; }
          applyPreview(d, event.clientX - d.x, event.clientY - d.y);
        }}
        onPointerUp={event => { if (drag.current?.pointerId === event.pointerId) finish(true); }}
        onPointerCancel={event => { if (drag.current?.pointerId === event.pointerId) finish(false); }}
        onLostPointerCapture={event => { if (drag.current?.pointerId === event.pointerId) finish(false); }}
        onKeyDown={event => {
          if (event.key === "Escape" && drag.current) {
            event.preventDefault();
            event.stopPropagation();
            finish(false);
            return;
          }
          const h = /[we]/.test(grip) && (event.key === "ArrowLeft" || event.key === "ArrowRight");
          const v = /[ns]/.test(grip) && (event.key === "ArrowUp" || event.key === "ArrowDown");
          if ((!h && !v) || event.altKey || event.ctrlKey || event.metaKey) return;
          event.preventDefault();
          event.stopPropagation();
          const node = target.current;
          if (!node || event.repeat || drag.current || !current.current.fresh()) return;
          const f = plan(node, scale);
          if (!f) return;
          if (v) fitContent(node, f.dimensions);
          const units = (event.shiftKey ? 12 : 1) * scale;
          const dx = h ? (event.key === "ArrowLeft" ? -units : units) : 0;
          const dy = v ? (event.key === "ArrowUp" ? -units : units) : 0;
          const d = { grip, node, button: event.currentTarget, pointerId: 0, x: 0, y: 0,
            frame: f.dimensions, original: f.original, patch: {}, restore: snapshot(node) };
          applyPreview(d, dx, dy);
          d.restore();
          current.current.preview();
          if (Object.keys(d.patch).length) { current.current.start(); current.current.commit(d.patch); }
        }} />;
    })}
    {active && <output className="box-resize-value" aria-live="off"
      style={{ left: Math.max(50, Math.min(vw - 50, (rect.left + rect.width / 2) * scale)), top: Math.max(36, rect.top * scale) }}>
      {number.format(Math.round(rect.width))} × {number.format(Math.round(rect.height))} px
    </output>}
  </>;
}
