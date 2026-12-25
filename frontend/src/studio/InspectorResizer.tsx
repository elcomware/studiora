import { useId, useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import "./inspector-resizer.css";

const step = 20;
const canvasNeeds = 320;
const panels = {
  // The page outline and a usable canvas come first.
  inspector: { key: "studiora:inspector-width-v1", property: "--inspector-width", controls: "studio-inspector",
    standard: 300, narrowest: 280, widest: 640, besides: () => 550 },
  // The outline takes what the inspector leaves, as it stands now.
  outline: { key: "studiora:outline-width-v1", property: "--outline-width", controls: "studio-outline",
    standard: 230, narrowest: 230, widest: 480,
    besides: (grip: Element | null) => canvasNeeds + (grip?.closest(".workspace")?.querySelector(".inspector")?.getBoundingClientRect().width || 300) },
};
type Side = keyof typeof panels;

const labels = {
  en: { inspector: "Resize the inspector", outline: "Resize the page outline", hint: "Drag, or use the Left and Right arrow keys. Double-click for the standard width." },
  fr: { inspector: "Redimensionner l’inspecteur", outline: "Redimensionner le plan des pages", hint: "Faites glisser ou utilisez les flèches Gauche et Droite. Double-cliquez pour la largeur standard." },
} as const;

function saved({ key, standard, narrowest, widest }: typeof panels[Side]) {
  try {
    const width = Number(localStorage.getItem(key));
    if (width >= narrowest && width <= widest) return width;
  } catch { /* storage can be unavailable in a private window */ }
  return standard;
}

/** The inner edge of a side panel: drag it, or move it with the arrow keys. */
export default function InspectorResizer({ side = "inspector" }: { side?: Side }) {
  const panel = panels[side];
  const { key, property, controls, standard, narrowest, widest } = panel;
  const { locale } = useText();
  const copy = labels[locale];
  const hint = useId();
  const grip = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; x: number; from: number }>();
  const [width, setWidth] = useState(() => saved(panel));
  const [dragging, setDragging] = useState(false);
  const [muted, setMuted] = useState(false);
  const current = useRef(width);

  useLayoutEffect(() => {
    grip.current?.closest<HTMLElement>(".workspace")?.style.setProperty(property, `${width}px`);
  }, [property, width]);
  const limit = () => Math.min(widest, Math.max(standard, window.innerWidth - panel.besides(grip.current)));
  const clamp = (next: number) => Math.round(Math.min(limit(), Math.max(narrowest, next)));
  const update = (next: number) => { current.current = clamp(next); setWidth(current.current); };
  const remember = () => {
    try { localStorage.setItem(key, String(current.current)); } catch { /* optional preference */ }
  };
  // A small window can show less than the chosen width.
  const shown = () => Math.min(current.current, limit());

  return <div ref={grip} className="inspector-resizer" data-side={side} role="separator" tabIndex={0} aria-orientation="vertical"
    aria-label={copy[side]} aria-describedby={hint} aria-controls={controls}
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
      if (drag.current?.pointer === event.pointerId) update(drag.current.from + (drag.current.x - event.clientX) * (side === "outline" ? -1 : 1));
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
      const next = event.key === (side === "outline" ? "ArrowRight" : "ArrowLeft") ? shown() + step
        : event.key === (side === "outline" ? "ArrowLeft" : "ArrowRight") ? shown() - step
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
