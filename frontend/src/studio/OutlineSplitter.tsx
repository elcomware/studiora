import { useEffect, useId, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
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
  const [hover, setHover] = useState(false);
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
  useEffect(() => {
    const owner = grip.current?.ownerDocument;
    if (!owner || !hover || muted || dragging) return;
    // A mouse-opened tip can be visible while the keyboard is elsewhere.
    // Dismiss it without moving focus or consuming the other control's Escape.
    const dismiss = (event: KeyboardEvent) => { if (event.key === "Escape") setMuted(true); };
    owner.addEventListener("keydown", dismiss, true);
    return () => owner.removeEventListener("keydown", dismiss, true);
  }, [hover, muted, dragging]);
  return <div ref={grip} className="outline-splitter" role="separator" tabIndex={0}
    aria-orientation="horizontal" aria-label={copy.label} aria-describedby={hint} aria-controls="studio-outline-pages-panel"
    aria-valuemin={24} aria-valuemax={65} aria-valuenow={value}
    data-muted={muted || dragging || undefined} data-dragging={dragging || undefined}
    onPointerEnter={() => { setMuted(false); setHover(true); }} onPointerLeave={() => setHover(false)}
    onFocus={() => setMuted(false)}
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

const structureHelp = {
  en: {
    label: "Structure help",
    usage: "Search names, then expand or select a row. Focus a row to see its layout details.",
    edge: "For edge-to-edge layout, select the outermost container and choose Full width.",
  },
  fr: {
    label: "Aide sur la structure",
    usage: "Recherchez un nom, puis dépliez ou sélectionnez une ligne. Placez le focus sur une ligne pour afficher ses détails.",
    edge: "Pour aller jusqu’aux bords, sélectionnez le conteneur extérieur et choisissez Pleine largeur.",
  },
} as const;

export function OutlineHelp() {
  const { locale } = useText();
  const copy = structureHelp[locale];
  const [open, setOpen] = useState(false);
  const id = useId();
  return <div className="outline-help">
    <button type="button" aria-label={copy.label} title={copy.label} aria-controls={id}
      aria-expanded={open} onClick={() => setOpen(!open)} onKeyDown={e => {
        if (open && e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
        }
      }}>
      <Icon name="help" size={16} />
    </button>
    <div id={id} className="outline-help-note" hidden={!open}>
      <p>{copy.usage}</p>
      <p>{copy.edge}</p>
    </div>
  </div>;
}
