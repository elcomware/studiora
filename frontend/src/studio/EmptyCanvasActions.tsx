import { useLayoutEffect, useRef, useState, type MutableRefObject } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import { canvasContentChoices } from "./emptyCanvasContent";
import type { Doc, DNode } from "./doc";
import { elementTool, usePaidTools } from "./paidTools";

const recentKey = "studiora.canvas.elements.v1";
function readRecent(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(recentKey) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 6) : [];
  } catch { return []; }
}

export default function CanvasContentActions({ frameDoc, design, path, target, scale, fresh, queueMeasure, onChoose }: {
  frameDoc: Document; design: Doc; path: string; target: DNode; scale: number;
  fresh: () => boolean; queueMeasure: MutableRefObject<(() => void) | undefined>;
  onChoose: (choice: string) => boolean;
}) {
  const { caption, locale } = useText();
  const french = locale === "fr";
  const empty = !target.children?.length;
  const label = empty
    ? (french ? "Ajouter du contenu au conteneur vide" : "Add content to empty container")
    : (french ? "Ajouter dans ce conteneur" : "Add inside this container");
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState(readRecent);
  const tools = usePaidTools();
  const lockOf = (type: string) => tools.state === "open" ? undefined : elementTool(type);
  const options = canvasContentChoices(design, path, target, query, recent).filter(({ type }) => tools.state !== "hidden" || !lockOf(type));
  const choose = (type: string) => {
    const lock = lockOf(type);
    if (lock) { setOpen(false); tools.show(lock); return; }
    if (!onChoose(type)) return;
    const next = [type, ...readRecent().filter(item => item !== type)].slice(0, 6);
    try { localStorage.setItem(recentKey, JSON.stringify(next)); } catch { /* optional device preference */ }
    setRecent(next);
    setOpen(false);
  };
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
      const rtl = element && win.getComputedStyle(element).direction === "rtl";
      const offset = Math.min((right - left) / 2, 16 / scale);
      const x = empty ? (left + right) / 2 : rtl ? left + offset : right - offset;
      const y = empty ? (top + bottom) / 2 : Math.min(bottom, top + 16 / scale);
      setAt({ x: clamp(x, w), y: clamp(y, h), width: w * scale, height: h * scale });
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
  }, [empty, frameDoc, path, queueMeasure, scale]);
  useLayoutEffect(() => {
    if (!open || !choices.current) return;
    const panel = choices.current;
    panel.querySelector("input")?.focus();
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.contains(target) && !plus.current?.contains(target)) setOpen(false);
    };
    panel.ownerDocument.addEventListener("pointerdown", outside);
    return () => panel.ownerDocument.removeEventListener("pointerdown", outside);
  }, [open]);
  if (!at) return null;
  const width = Math.min(224, at.width - 8);
  const below = at.height - at.y >= Math.min(at.y, 250);
  return <>
    <button ref={plus} className="canvas-column-edge" type="button" aria-expanded={open}
      aria-label={label} title={label} style={{ left: at.x, top: at.y }}
      onClick={() => {
        if (!fresh()) return;
        if (!open) { setRecent(readRecent()); setQuery(""); }
        setOpen(!open);
      }}>
      <Icon name="new" size={16} />
    </button>
    {open && <div ref={choices} className="canvas-context canvas-insert-choices" role="group" aria-label={label}
      style={{ left: Math.max(4, Math.min(at.x - 50, at.width - width - 4)), width,
        maxHeight: Math.max(32, Math.min(265, (below ? at.height - at.y : at.y) - 20)),
        ...(below ? { top: at.y + 16 } : { bottom: at.height - at.y + 16 }) }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          event.preventDefault();
          setOpen(false);
          plus.current?.focus();
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          const buttons = [...event.currentTarget.querySelectorAll("button")];
          if (!buttons.length) return;
          event.preventDefault();
          const index = buttons.indexOf(event.target as HTMLButtonElement);
          const next = event.key === "ArrowDown" ? index + 1 : index < 0 ? buttons.length - 1 : index - 1;
          if (next < 0) event.currentTarget.querySelector("input")?.focus();
          else buttons[next % buttons.length].focus();
        }
      }}>
      <input className="canvas-insert-search" type="search" maxLength={96} value={query}
        aria-label={french ? "Rechercher un élément" : "Search elements"}
        placeholder={french ? "Rechercher…" : "Search…"}
        onChange={event => setQuery(event.target.value)}
        onKeyDown={event => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing || !options.length) return;
          event.preventDefault();
          choose(options[0].type);
        }} />
      {options.length === 0 && <p role="status">{french ? "Aucun élément correspondant" : "No matching elements"}</p>}
      {options.map(({type, label}) =>
        <button key={type} type="button" onClick={() => choose(type)}>
          <Icon name="new" size={16} /><span>{caption(label)}</span>{lockOf(type) && <Icon name="lock" size={12} />}
        </button>,
      )}
    </div>}
  </>;
}
