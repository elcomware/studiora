import { useEffect, useId, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import "./outline-splitter.css";

const key = "studiora:outline-split-v1";
const labels = {
  en: { label: "Resize Pages and Structure", hint: "Drag up or down, or use the Up and Down arrow keys." },
  fr: { label: "Redimensionner Pages et Structure", hint: "Faites glisser ou utilisez les flèches Haut et Bas." },
} as const;
const clamp = (n: number) => Math.min(65, Math.max(24, Math.round(n)));
function saved() {
  try {
    const value = localStorage.getItem(key);
    const n = Number(value);
    if (value !== null && Number.isFinite(n)) return clamp(n);
  } catch { /* storage can be unavailable in a private window */ }
  return 42;
}

export default function OutlineSplitter() {
  const { locale } = useText();
  const copy = labels[locale];
  const grip = useRef<HTMLDivElement>(null);
  const start = useRef<{ pointer: number; y: number; from: number; height: number }>();
  const [value, setValue] = useState(saved);
  const current = useRef(value);
  const [muted, setMuted] = useState(false);
  const [dragging, setDragging] = useState(false);
  const hint = useId();

  const update = (n: number) => {
    const next = clamp(n);
    current.current = next;
    grip.current?.parentElement?.style.setProperty("--outline-split", `${next}%`);
    setValue(next);
  };
  const remember = () => {
    try { localStorage.setItem(key, String(current.current)); } catch { /* optional preference */ }
  };
  useEffect(() => {
    const parent = grip.current?.parentElement;
    parent?.style.setProperty("--outline-split", `${current.current}%`);
    return () => { parent?.style.removeProperty("--outline-split"); };
  }, []);
  return <div ref={grip} className="outline-splitter" role="separator" tabIndex={0}
    aria-orientation="horizontal" aria-label={copy.label} aria-describedby={hint}
    aria-valuemin={24} aria-valuemax={65} aria-valuenow={value}
    data-muted={muted || dragging || undefined} data-dragging={dragging || undefined}
    onPointerEnter={() => setMuted(false)} onFocus={() => setMuted(false)}
    onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0) return;
      const host = e.currentTarget.parentElement;
      if (!host?.clientHeight) return;
      e.currentTarget.focus({ preventScroll: true });
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current = { pointer: e.pointerId, y: e.clientY, from: current.current, height: host.clientHeight };
      setDragging(true);
    }}
    onPointerMove={e => {
      const drag = start.current;
      if (drag?.pointer === e.pointerId) update(drag.from + (e.clientY - drag.y) * 100 / drag.height);
    }}
    onPointerCancel={e => {
      const drag = start.current;
      if (drag?.pointer === e.pointerId) update(drag.from);
    }}
    onLostPointerCapture={e => {
      if (start.current?.pointer !== e.pointerId) return;
      start.current = undefined;
      setDragging(false);
      remember();
    }}
    onDoubleClick={() => { update(42); remember(); }}
    onKeyDown={e => {
      if (e.key === "Escape") {
        setMuted(true);
        if (start.current) {
          const drag = start.current;
          update(drag.from);
          if (e.currentTarget.hasPointerCapture(drag.pointer)) e.currentTarget.releasePointerCapture(drag.pointer);
        }
        e.stopPropagation();
        return;
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const next = e.key === "ArrowUp" ? current.current - 3 : e.key === "ArrowDown" ? current.current + 3 :
        e.key === "Home" ? 24 : e.key === "End" ? 65 : undefined;
      if (next === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      update(next);
      remember();
    }}>
    <span role="tooltip" id={hint}>{copy.hint}</span>
  </div>;
}
