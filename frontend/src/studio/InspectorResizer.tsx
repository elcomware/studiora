import { useId, useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import "./inspector-resizer.css";

const key = "studiora:inspector-width-v1";
const standard = 300;
const narrowest = 280;
const widest = 640;
const step = 20;
// What the page outline and a usable canvas need beside the inspector.
const besides = 550;

const labels = {
  en: { label: "Resize the inspector", hint: "Drag, or use the Left and Right arrow keys. Double-click for the standard width." },
  fr: { label: "Redimensionner l’inspecteur", hint: "Faites glisser ou utilisez les flèches Gauche et Droite. Double-cliquez pour la largeur standard." },
} as const;

const limit = () => Math.min(widest, Math.max(standard, window.innerWidth - besides));
const clamp = (width: number) => Math.round(Math.min(limit(), Math.max(narrowest, width)));

function saved() {
  try {
    const width = Number(localStorage.getItem(key));
    if (width >= narrowest && width <= widest) return width;
  } catch { /* storage can be unavailable in a private window */ }
  return standard;
}

/** The inspector's edge: drag it, or move it with the arrow keys. */
export default function InspectorResizer() {
  const { locale } = useText();
  const copy = labels[locale];
  const hint = useId();
  const grip = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; x: number; from: number }>();
  const [width, setWidth] = useState(saved);
  const [dragging, setDragging] = useState(false);
  const [muted, setMuted] = useState(false);
  const current = useRef(width);

  useLayoutEffect(() => {
    grip.current?.closest<HTMLElement>(".workspace")?.style.setProperty("--inspector-width", `${width}px`);
  }, [width]);
  const update = (next: number) => { current.current = clamp(next); setWidth(current.current); };
  const remember = () => {
    try { localStorage.setItem(key, String(current.current)); } catch { /* optional preference */ }
  };
  // A small window can show less than the chosen width.
  const shown = () => Math.min(current.current, limit());

  return <div ref={grip} className="inspector-resizer" role="separator" tabIndex={0} aria-orientation="vertical"
    aria-label={copy.label} aria-describedby={hint} aria-controls="studio-inspector"
    aria-valuemin={narrowest} aria-valuemax={widest} aria-valuenow={width} aria-valuetext={`${width} px`}
    data-dragging={dragging || undefined} data-muted={muted || dragging || undefined}
    onPointerEnter={() => setMuted(false)} onFocus={() => setMuted(false)}
    onPointerDown={(event) => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { pointer: event.pointerId, x: event.clientX, from: shown() };
      setDragging(true);
    }}
    onPointerMove={(event) => {
      if (drag.current?.pointer === event.pointerId) update(drag.current.from + drag.current.x - event.clientX);
    }}
    onPointerCancel={() => { if (drag.current) update(drag.current.from); }}
    onLostPointerCapture={() => { drag.current = undefined; setDragging(false); remember(); }}
    onDoubleClick={() => { update(standard); remember(); }}
    onKeyDown={(event) => {
      if (event.key === "Escape") {
        setMuted(true);
        if (drag.current) {
          update(drag.current.from);
          event.currentTarget.releasePointerCapture(drag.current.pointer);
        }
        event.stopPropagation();
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const next = event.key === "ArrowLeft" ? shown() + step : event.key === "ArrowRight" ? shown() - step
        : event.key === "Home" ? narrowest : event.key === "End" ? widest : undefined;
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      update(next);
      remember();
    }}>
    <span role="tooltip" id={hint}>{copy.hint}</span>
  </div>;
}
