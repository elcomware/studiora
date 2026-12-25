import type { CSSProperties, ReactNode } from "react";
import "./visual-choice.css";

type Look = { cols: number; kind: "segments" | "tiles" | "pad"; order?: readonly string[]; glyph: (value: string) => ReactNode };

const lines = (...d: string[]) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
  {d.map((path) => <path key={path} d={path} />)}</svg>;
const word = (value: string, style?: CSSProperties) => <span className="visual-choice-word" style={style} aria-hidden="true">{value}</span>;
const piece = (name: string, value?: string, style?: CSSProperties) => <span className={`visual-choice-${name}`} data-value={value} style={style} aria-hidden="true" />;

const pad: Look = {
  cols: 3, kind: "pad", glyph: () => null,
  order: ["top left", "top", "top right", "left", "center", "right", "bottom left", "bottom", "bottom right"],
};

// Settings that are quicker to recognise than to read. The words stay as the
// names of the buttons and show on hover.
const looks: Record<string, Look> = {
  textAlign: { cols: 3, kind: "segments", glyph: (value) => lines("M4 6h16", value === "left" ? "M4 12h10" : value === "right" ? "M10 12h10" : "M7 12h10", "M4 18h16") },
  textTransform: { cols: 4, kind: "segments", glyph: (value) => value === "none" ? lines("M6 12h12") : word(value === "uppercase" ? "AB" : value === "lowercase" ? "ab" : "Ab") },
  textDecoration: { cols: 2, kind: "segments", glyph: (value) => value === "none" ? lines("M6 12h12") : word("U", { textDecoration: "underline" }) },
  borderStyle: { cols: 4, kind: "segments", glyph: (value) => value === "none" ? lines("M6 6l12 12M18 6L6 18") : piece("line", undefined, { borderBlockStartStyle: value as "solid" }) },
  borderSides: { cols: 6, kind: "segments", glyph: (value) => piece("edges", value) },
  gradientType: { cols: 2, kind: "segments", glyph: (value) => piece("gradient", value) },
  textureTone: { cols: 2, kind: "segments", glyph: (value) => piece("tone", value) },
  shadow: { cols: 4, kind: "tiles", glyph: (value) => piece("shadow", value) },
  texture: { cols: 5, kind: "tiles", glyph: (value) => piece("texture", value) },
  imageRatio: { cols: 5, kind: "tiles", glyph: (value) => {
    const [width, height] = value.split(":").map(Number);
    if (!height) return lines("M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5");
    const scale = 20 / Math.max(width, height);
    return piece("ratio", undefined, { inlineSize: width * scale, blockSize: height * scale });
  } },
  backgroundPosition: pad,
  imagePosition: pad,
};

export const hasLook = (prop: string) => prop in looks;
/** Pictures with a word below need the whole width of the panel. */
export const isWide = (prop: string) => looks[prop]?.kind === "tiles";

/** One of a few values, picked by its look. Pressing the picked one again goes
 * back to the default, as an empty value does everywhere else. */
export function VisualChoice({ id, prop, label, value, actual, values, name, onChange }: {
  id: string; prop: string; label: string; value: string;
  /** What applies while nothing is picked. */
  actual?: string;
  values: readonly string[]; name: (value: string) => string; onChange: (value: string) => void;
}) {
  const look = looks[prop];
  const order = look.order ?? values;
  const entry = Math.max(0, order.indexOf(value || actual || ""));
  return <div className="visual-choice" data-kind={look.kind} role="group" aria-label={label} style={{ "--cols": look.cols } as CSSProperties}
    onKeyDown={(event) => {
      const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
      const move = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: look.cols, ArrowUp: -look.cols }[event.key];
      if (!move || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const buttons = [...event.currentTarget.querySelectorAll("button")];
      buttons[buttons.indexOf(event.target as HTMLButtonElement) + move]?.focus();
    }}>
    {order.map((item, index) => <button key={item} type="button" id={index === entry ? id : undefined} tabIndex={index === entry ? 0 : -1}
      data-value={item} data-actual={!value && item === actual || undefined} aria-pressed={value === item} aria-label={name(item)} title={name(item)}
      onClick={() => onChange(value === item ? "" : item)}>
      {look.glyph(item)}
      {look.kind === "tiles" && <small aria-hidden="true">{prop === "imageRatio" && item.includes(":") ? item : name(item)}</small>}
    </button>)}
  </div>;
}
