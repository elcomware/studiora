import { useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode } from "./doc";
import { authoredHeight, authoredWidth, imageSizeProps, resizeImage, type ImageFrame, type ImageGrip, type ImageSize } from "./imageResize";
import type { PreviewDevice } from "./styles";
import "./box-resize-handles.css";

const grips: readonly ImageGrip[] = ["w", "sw", "s", "se", "e"];
const names = {
  en: { e: "Right edge", w: "Left edge", s: "Bottom edge", se: "Bottom right corner", sw: "Bottom left corner" },
  fr: { e: "Bord droit", w: "Bord gauche", s: "Bord inférieur", se: "Coin inférieur droit", sw: "Coin inférieur gauche" },
} as const;
const numeric = (value: string) => parseFloat(value) || 0;

// The canvas marks the photo itself, or the figure around a captioned one.
type Photo = { box: HTMLElement; img: HTMLElement };
function photoAt(doc: Document, path: string): Photo | undefined {
  const box = doc.querySelector<HTMLElement>(`[data-studiora="${CSS.escape(path)}"]`);
  const img = box?.tagName === "IMG" ? box : box?.querySelector<HTMLElement>("img");
  return box && img ? { box, img } : undefined;
}

/** Shows a size without saving it, and returns the way back. */
function draw({ box, img }: Photo, size: ImageSize) {
  const saved = [box, img].map(element => [element, element.getAttribute("style")] as const);
  if (size.width !== undefined) {
    box.style.width = `${size.width}px`;
    if (box !== img) {
      img.style.width = "100%";
      // A label's grid would otherwise keep the photo's own proportions.
      box.style.setProperty("--studiora-photo-track", "100%");
    }
  }
  if (size.height !== undefined) {
    if (size.width === undefined) img.style.width = `${img.offsetWidth}px`;
    img.style.height = `${size.height}px`;
    img.style.aspectRatio = "auto";
    if (img.ownerDocument.defaultView?.getComputedStyle(img).objectFit === "fill") img.style.objectFit = "cover";
  }
  return () => {
    for (const [element, style] of saved) {
      if (style === null) element.removeAttribute("style");
      else element.setAttribute("style", style);
    }
  };
}

function measure(photo: Photo, node: DNode, device: PreviewDevice, scale: number): ImageFrame | undefined {
  const parent = photo.box.parentElement, view = photo.box.ownerDocument.defaultView;
  if (!parent || !view || view.getComputedStyle(photo.box).transform !== "none") return;
  const before = photo.img.getBoundingClientRect();
  if (before.width < 24 || before.height < 10) return;
  const css = view.getComputedStyle(parent);
  const room = parent.getBoundingClientRect().width - numeric(css.paddingLeft) - numeric(css.paddingRight) -
    numeric(css.borderLeftWidth) - numeric(css.borderRightWidth);
  // Ask the page which edge stays put instead of guessing from its layout.
  const step = Math.min(20, before.width / 4);
  const restore = draw(photo, { width: before.width - step });
  const after = photo.img.getBoundingClientRect();
  restore();
  const change = before.width - after.width;
  // The page's own CSS decides this width, so a drag could not keep it.
  if (Math.abs(change - step) > 2) return;
  return {
    width: before.width, height: before.height, room, scale,
    shift: Math.min(1, Math.max(0, (after.left - before.left) / change)),
    percent: authoredWidth(node, device).endsWith("%"),
    fixedHeight: !!authoredHeight(node, device),
  };
}

type Gesture = {
  grip: ImageGrip; photo: Photo; button: HTMLButtonElement; pointerId: number;
  x: number; y: number; frame: ImageFrame; size: ImageSize; restore: () => void;
};

export default function ImageResizeHandles({ doc, path, node, device, scale, fresh, start, preview, commit }: {
  doc: Document; path: string; node: DNode; device: PreviewDevice; scale: number;
  fresh: () => boolean; start: () => void;
  preview: (values?: Record<string, string>) => void; commit: (values: Record<string, string>) => void;
}) {
  const { locale, number } = useText();
  const french = locale === "fr";
  const drag = useRef<Gesture>();
  const current = useRef({ fresh, preview, commit, node, device });
  current.current = { fresh, preview, commit, node, device };
  const [place, setPlace] = useState<{ rect: DOMRect; shift: number }>();
  const [active, setActive] = useState<ImageGrip>();
  const update = useRef<() => void>();

  const finish = (apply: boolean) => {
    const d = drag.current;
    if (!d) return;
    drag.current = undefined;
    const valid = d.photo.img.isConnected && current.current.fresh();
    d.restore();
    if (d.button.hasPointerCapture(d.pointerId)) d.button.releasePointerCapture(d.pointerId);
    current.current.preview();
    setActive(undefined);
    const values = imageSizeProps(current.current.node, current.current.device, d.frame, d.size);
    if (apply && valid && Object.keys(values).length) current.current.commit(values);
    update.current?.();
  };

  useLayoutEffect(() => {
    const win = doc.defaultView;
    if (!win) return;
    let frame = 0;
    let watched: Element | undefined;
    const observer = new ResizeObserver(enqueue);
    function refresh() {
      frame = 0;
      const photo = current.current.fresh() ? photoAt(doc, path) : undefined;
      if (photo?.img !== watched) {
        if (drag.current) finish(false);
        observer.disconnect();
        observer.observe(doc.documentElement);
        if (photo) observer.observe(photo.img);
        watched = photo?.img;
      }
      if (drag.current) {
        const { photo: held, frame: { shift } } = drag.current;
        setPlace({ rect: held.img.getBoundingClientRect(), shift });
        return;
      }
      const measured = photo && measure(photo, current.current.node, current.current.device, scale);
      setPlace(photo && measured ? { rect: photo.img.getBoundingClientRect(), shift: measured.shift } : undefined);
    }
    function enqueue() { if (!frame) frame = requestAnimationFrame(refresh); }
    function cancel() { finish(false); enqueue(); }
    const mutations = new MutationObserver(enqueue);
    mutations.observe(doc.body, { subtree: true, childList: true });
    mutations.observe(doc.documentElement, { attributes: true, attributeFilter: ["dir"] });
    update.current = enqueue;
    win.addEventListener("scroll", enqueue, { passive: true });
    win.addEventListener("resize", cancel);
    window.addEventListener("blur", cancel);
    refresh();
    return () => {
      update.current = undefined;
      finish(false);
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      mutations.disconnect();
      win.removeEventListener("scroll", enqueue);
      win.removeEventListener("resize", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [doc, path, scale]);

  if (!place) return null;
  const { rect, shift } = place;
  const vw = doc.documentElement.clientWidth * scale, vh = doc.documentElement.clientHeight * scale;

  function begin(grip: ImageGrip, button: HTMLButtonElement, pointerId: number, x: number, y: number): Gesture | undefined {
    const photo = photoAt(doc, path);
    if (!photo || drag.current || !current.current.fresh()) return;
    const frame = measure(photo, node, device, scale);
    return frame && { grip, photo, button, pointerId, x, y, frame, size: {}, restore: () => {} };
  }
  function apply(d: Gesture, dx: number, dy: number) {
    d.restore();
    const asked = resizeImage(d.frame, d.grip, dx, dy);
    d.restore = draw(d.photo, asked);
    // Store what the page really shows: a maximum width or other rule may
    // stop the photo before the pointer does.
    const shown = d.photo.img.getBoundingClientRect();
    d.size = {};
    if (asked.width !== undefined && Math.abs(shown.width - d.frame.width) >= 1) d.size.width = Math.round(shown.width);
    if (asked.height !== undefined && Math.abs(shown.height - d.frame.height) >= 1) d.size.height = Math.round(shown.height);
    current.current.preview(imageSizeProps(current.current.node, current.current.device, d.frame, d.size));
    update.current?.();
  }

  return <>
    {grips.map(grip => {
      if (grip.includes("w") && shift < 0.1 || grip.includes("e") && shift > 0.9) return null;
      const x = (grip.includes("w") ? rect.left : grip.includes("e") ? rect.right : rect.left + rect.width / 2) * scale;
      const y = (grip.includes("s") ? rect.bottom : rect.top + rect.height / 2) * scale;
      if (active !== grip && (x < 0 || y < 0 || x > vw || y > vh)) return null;
      const label = `${french ? "Redimensionner la photo" : "Resize photo"}: ${names[french ? "fr" : "en"][grip]}`;
      return <button key={grip} type="button" aria-label={label} title={label} className="box-resize-grip"
        aria-description={french ? "Utilisez les flèches pour redimensionner ou Maj pour un pas plus grand." : "Use the arrow keys to resize. Hold Shift for a larger step."}
        data-image-resize={grip} data-box-resize={grip} data-resizing={active === grip || undefined}
        style={{ left: Math.max(8, Math.min(vw - 8, x)), top: Math.max(8, Math.min(vh - 8, y)) }}
        onPointerDown={event => {
          if (event.button !== 0) return;
          const d = begin(grip, event.currentTarget, event.pointerId, event.clientX, event.clientY);
          if (!d) return;
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true });
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = d;
          setActive(grip);
          start();
        }}
        onPointerMove={event => {
          const d = drag.current;
          if (d?.pointerId !== event.pointerId) return;
          if (!current.current.fresh() || !d.photo.img.isConnected) { finish(false); return; }
          apply(d, event.clientX - d.x, event.clientY - d.y);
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
          const across = event.key === "ArrowLeft" || event.key === "ArrowRight";
          if (!across && event.key !== "ArrowUp" && event.key !== "ArrowDown" || event.altKey || event.ctrlKey || event.metaKey) return;
          if (across ? grip === "s" : grip === "e" || grip === "w") return;
          event.preventDefault();
          event.stopPropagation();
          if (event.repeat) return;
          const d = begin(grip, event.currentTarget, 0, 0, 0);
          if (!d) return;
          // One press changes the size by one step, wherever the photo is pinned.
          const follow = grip.includes("w") ? d.frame.shift : 1 - d.frame.shift;
          const units = (event.shiftKey ? 12 : 1) * scale * (event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1);
          apply(d, across ? units * follow : 0, across ? 0 : units);
          d.restore();
          current.current.preview();
          const values = imageSizeProps(node, device, d.frame, d.size);
          if (Object.keys(values).length) { start(); commit(values); }
        }} />;
    })}
    {active && <output className="box-resize-value" aria-live="off"
      style={{ left: Math.max(50, Math.min(vw - 50, (rect.left + rect.width / 2) * scale)), top: Math.max(36, rect.top * scale) }}>
      {number.format(Math.round(rect.width))} × {number.format(Math.round(rect.height))} px
    </output>}
  </>;
}
