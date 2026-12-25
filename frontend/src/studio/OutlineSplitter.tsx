import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import "./outline-splitter.css";

const key = "studiora:outline-split-v1";
const foldedKey = "studiora:structure-folded";
const labels = {
  en: { label: "Resize Pages and Structure", hint: "Drag up or down, or use the Up and Down arrow keys. Press Enter to fold or unfold Structure.",
    fold: "Collapse Structure", expand: "Expand Structure", folded: "Structure collapsed" },
  fr: { label: "Redimensionner Pages et Structure", hint: "Faites glisser ou utilisez les flèches Haut et Bas. Appuyez sur Entrée pour replier ou déplier la structure.",
    fold: "Replier la structure", expand: "Déplier la structure", folded: "Structure repliée" },
} as const;
const minimum = 0;
const maximum = 65;
const clamp = (n: number) => Math.min(maximum, Math.max(minimum, Math.round(n)));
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
  const [folded, setFolded] = useState(() => {
    try { return localStorage.getItem(foldedKey) === "1"; } catch { return false; }
  });
  const current = useRef(value);
  const toolbarHeight = useRef(0);
  const pageRows = useRef<HTMLElement | null>(null);
  const [muted, setMuted] = useState(false);
  const [hover, setHover] = useState(false);
  const [dragging, setDragging] = useState(false);
  const hint = useId();
  const host = () => grip.current?.parentElement?.parentElement;
  const toggle = () => {
    const next = !folded;
    setFolded(next);
    try { localStorage.setItem(foldedKey, next ? "1" : "0"); } catch { /* optional preference */ }
  };

  const update = (n: number) => {
    const next = clamp(n);
    current.current = next;
    host()?.style.setProperty("--outline-split", String(next / 100));
    pageRows.current?.toggleAttribute("hidden", next === minimum && !folded);
    setValue(next);
  };
  const remember = () => {
    try { localStorage.setItem(key, String(current.current)); } catch { /* optional preference */ }
  };
  useLayoutEffect(() => {
    const parent = host();
    const toolbar = parent?.querySelector<HTMLElement>(":scope > .editor-outline-pages > .outline-page-toolbar");
    if (!parent || !toolbar) return;
    const rows = parent.querySelector<HTMLElement>(":scope > .editor-outline-pages > .outline-scroll");
    pageRows.current = rows;
    parent.style.setProperty("--outline-split", String(current.current / 100));
    const measure = () => {
      toolbarHeight.current = toolbar.getBoundingClientRect().height + (parseFloat(getComputedStyle(toolbar).marginBlockEnd) || 0);
      parent.style.setProperty("--outline-toolbar", `${toolbarHeight.current}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(toolbar);
    return () => {
      observer.disconnect();
      parent.style.removeProperty("--outline-split");
      parent.style.removeProperty("--outline-toolbar");
      rows?.removeAttribute("hidden");
      pageRows.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    pageRows.current?.toggleAttribute("hidden", current.current === minimum && !folded);
  }, [folded]);
  useEffect(() => {
    const owner = grip.current?.ownerDocument;
    if (!owner || !hover || muted || dragging) return;
    // A mouse-opened tip can be visible while the keyboard is elsewhere.
    // Dismiss it without moving focus or consuming the other control's Escape.
    const dismiss = (event: KeyboardEvent) => { if (event.key === "Escape") setMuted(true); };
    owner.addEventListener("keydown", dismiss, true);
    return () => owner.removeEventListener("keydown", dismiss, true);
  }, [hover, muted, dragging]);
  return <div className="outline-splitbar" data-structure-folded={folded || undefined}>
    <div ref={grip} className="outline-splitter" role="separator" tabIndex={0}
    aria-orientation="horizontal" aria-label={copy.label} aria-describedby={hint} aria-controls="studio-outline-pages-panel"
    aria-valuemin={minimum} aria-valuemax={maximum} aria-valuenow={value} aria-valuetext={folded ? copy.folded : undefined}
    data-muted={muted || dragging || undefined} data-dragging={dragging || undefined}
    onPointerEnter={() => { setMuted(false); setHover(true); }} onPointerLeave={() => setHover(false)}
    onFocus={() => setMuted(false)}
    onPointerDown={e => {
      if (folded || !e.isPrimary || e.button !== 0) return;
      const panel = host();
      if (!panel?.clientHeight) return;
      e.preventDefault(); // or WebKit selects the words it passes
      e.currentTarget.focus({ preventScroll: true });
      e.currentTarget.setPointerCapture(e.pointerId);
      const { paddingBlockStart, paddingBlockEnd } = getComputedStyle(panel);
      const height = panel.clientHeight - toolbarHeight.current - parseFloat(paddingBlockStart) - parseFloat(paddingBlockEnd);
      start.current = { pointer: e.pointerId, y: e.clientY, from: current.current, height: Math.max(1, height) };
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
    onDoubleClick={() => { if (folded) toggle(); else { update(42); remember(); } }}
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
      if (e.key === "Enter" && !start.current) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) toggle();
        return;
      }
      if (folded) return;
      const next = e.key === "ArrowUp" ? current.current - 3 : e.key === "ArrowDown" ? current.current + 3 :
        e.key === "Home" ? minimum : e.key === "End" ? maximum : undefined;
      if (next === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      update(next);
      remember();
    }}>
    <span role="tooltip" id={hint}>{copy.hint}</span>
    </div>
    <button className="outline-structure-toggle" type="button" onClick={toggle}
      title={folded ? copy.expand : copy.fold} aria-label={folded ? copy.expand : copy.fold}
      aria-expanded={!folded} aria-controls="studio-outline-structure-panel">
      {folded && <b>Structure</b>}
      <Icon name={folded ? "back" : "forward"} size={14} />
    </button>
  </div>;
}

const structureHelp = {
  en: {
    label: "Structure help", open: "Open every row", close: "Close every row",
    usage: "Select a row to edit that element, or drag it to another place. Point at a row to see the element on the page.",
    edge: "For edge-to-edge layout, select the outermost container and choose Full width.",
  },
  fr: {
    label: "Aide sur la structure", open: "Ouvrir toutes les lignes", close: "Fermer toutes les lignes",
    usage: "Sélectionnez une ligne pour modifier l’élément, ou faites-la glisser ailleurs. Survolez-la pour voir l’élément dans la page.",
    edge: "Pour aller jusqu’aux bords, sélectionnez le conteneur extérieur et choisissez Pleine largeur.",
  },
} as const;

/** Opens or closes every row of the tree. */
export function OutlineSpread({ open, onChange }: { open: boolean; onChange: () => void }) {
  const { locale } = useText();
  const label = structureHelp[locale][open ? "close" : "open"];
  return <button type="button" className="outline-spread" aria-label={label} title={label} onClick={onChange}>
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={open ? "M4.5 2.5 8 6l3.5-3.5M4.5 13.5 8 10l3.5 3.5" : "M4.5 6 8 2.5 11.5 6M4.5 10 8 13.5l3.5-3.5"} />
    </svg>
  </button>;
}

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
