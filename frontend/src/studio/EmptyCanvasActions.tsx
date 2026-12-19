import { useLayoutEffect, useRef, useState, type MutableRefObject } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import { emptyCanvasChoices } from "./emptyCanvasContent";
import type { Doc, DNode } from "./doc";

export function EmptyCanvasActions({ frameDoc, design, path, target, scale, fresh, queueMeasure, onChoose }: {
  frameDoc: Document; design: Doc; path: string; target: DNode; scale: number;
  fresh: () => boolean; queueMeasure: MutableRefObject<(() => void) | undefined>;
  onChoose: (choice: string) => boolean;
}) {
  const { caption, locale } = useText();
  const label = locale === "fr" ? "Ajouter du contenu au conteneur vide" : "Add content to empty container";
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{x: number; y: number; width: number; height: number}>();
  const plus = useRef<HTMLButtonElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const live = useRef(fresh);
  live.current = fresh;
  useLayoutEffect(() => {
    const win = frameDoc.defaultView;
    if (!win) return;
    let scheduled = 0;
    let element: Element | null = null;
    const observer = new ResizeObserver(queue);
    const scan = () => {
      scheduled = 0;
      const next = live.current() ? frameDoc.querySelector(`[data-studiora="${CSS.escape(path)}"]`) : null;
      if (next !== element) {
        observer.disconnect();
        if (next) observer.observe(next);
        element = next;
      }
      const box = element?.getBoundingClientRect();
      const w = frameDoc.documentElement.clientWidth, h = frameDoc.documentElement.clientHeight;
      const left = Math.max(0, box?.left ?? 0), right = Math.min(w, box?.right ?? 0);
      const top = Math.max(0, box?.top ?? 0), bottom = Math.min(h, box?.bottom ?? 0);
      if (right <= left || bottom <= top || w * scale < 32 || h * scale < 32) {
        setAt(undefined);
        setOpen(false);
        return;
      }
      const clamp = (value: number, max: number) => Math.max(16, Math.min(max * scale - 16, value * scale));
      setAt({ x: clamp((left + right) / 2, w), y: clamp((top + bottom) / 2, h), width: w * scale, height: h * scale });
    };
    function queue() { if (!scheduled) scheduled = requestAnimationFrame(scan); }
    queueMeasure.current = queue;
    win.addEventListener("scroll", queue, { passive: true });
    win.addEventListener("resize", queue);
    scan();
    return () => {
      if (scheduled) cancelAnimationFrame(scheduled);
      observer.disconnect();
      win.removeEventListener("scroll", queue);
      win.removeEventListener("resize", queue);
      queueMeasure.current = undefined;
    };
  }, [frameDoc, path, queueMeasure, scale]);
  useLayoutEffect(() => {
    if (!open || !choices.current) return;
    const panel = choices.current;
    panel.querySelector("button")?.focus();
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.contains(target) && !plus.current?.contains(target)) setOpen(false);
    };
    panel.ownerDocument.addEventListener("pointerdown", outside);
    return () => panel.ownerDocument.removeEventListener("pointerdown", outside);
  }, [open]);
  if (!at) return null;
  return <>
    <button ref={plus} className="canvas-column-edge" type="button" aria-expanded={open}
      aria-label={label} title={label} style={{ left: at.x, top: at.y }}
      onClick={() => { if (fresh()) setOpen(previous => !previous); }}>
      <Icon name="new" size={16} />
    </button>
    {open && <div ref={choices} className="canvas-context" role="group" aria-label={label}
      style={{ left: Math.max(4, Math.min(at.x - 57, at.width - 132)),
        ...(at.height - at.y > 116 ? { top: at.y + 16 } : { bottom: Math.max(4, at.height - at.y + 16) }) }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        event.preventDefault();
        setOpen(false);
        plus.current?.focus();
      }}>
      {emptyCanvasChoices(design, path, target).map(({type, label}) =>
        <button key={type} type="button" onClick={() => { if (onChoose(type)) setOpen(false); }}>
          <Icon name="new" size={16} /><span>{caption(label)}</span>
        </button>,
      )}
    </div>}
  </>;
}
