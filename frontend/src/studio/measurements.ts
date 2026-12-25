export type MeasurementKind = "length" | "box" | "fontSize" | "number" | "angle" | "turn" | "integer";

type StepOptions = {
  kind: MeasurementKind;
  fallback?: string;
  allowNegative?: boolean;
  resolve?: (token: string) => string;
};

const scalar = /^(-?(?:\d+(?:\.\d+)?|\.\d+))(px|rem|em|%|vh|vw|ch)?$/;
const plain = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;

export function normalizeMeasurement(value: string, kind: MeasurementKind): string {
  const trimmed = value.trim();
  // Degrees and whole numbers carry no unit in a design; a typed one is harmless.
  if (kind === "angle" || kind === "turn") return trimmed.replace(/\s*(?:deg|°)$/i, "");
  if (kind === "number" || kind === "integer" || !trimmed) return trimmed;
  return trimmed.split(/\s+/).map((typed) => {
    const part = typed.replace(/^(-?)\./, "$10.");
    if (!plain.test(part)) return part;
    const n = Number(part);
    return !Number.isFinite(n) ? part : n === 0 ? "0" : `${n}px`;
  }).join(" ");
}

const ranges = { angle: [-180, 180], turn: [0, 359], integer: [-9999, 9999] } as const;

/** Whether a normalized value can be stored. A design with one bad value cannot
 * be saved at all, so a field keeps an unfinished or mistyped one to itself.
 * Names pass: they can be a token of the site or a word like auto. */
export function acceptsMeasurement(value: string, kind: MeasurementKind): boolean {
  if (!value) return true;
  if (kind === "number") return /^\d(?:\.\d+)?$/.test(value);
  if (kind === "angle" || kind === "turn" || kind === "integer") {
    const [lower, upper] = ranges[kind];
    return /^-?\d+$/.test(value) && Number(value) >= lower && Number(value) <= upper;
  }
  return value.split(/\s+/).every((part) => scalar.test(part) || /^[a-z]/i.test(part));
}

/** The units a field offers; none for a plain number. */
export function unitsFor(kind: MeasurementKind): readonly string[] {
  return kind === "length" || kind === "box" ? ["px", "rem", "em", "%", "vw", "vh", "ch"] : kind === "fontSize" ? ["px", "rem", "em", "%", "vw"] : [];
}

/** The unit of a single length, or "" for names, plain numbers and lists. */
export const unitOf = (value: string): string => scalar.exec(value.trim())?.[2] ?? "";

/** The same length in another unit. Only px and rem have a fixed ratio, so a
 * share of the parent or the window keeps the number, up to the whole of it. */
export function convertUnit(value: string, unit: string): string | null {
  const m = scalar.exec(value.trim());
  if (!m) return null;
  const from = m[2] ?? "px";
  if (from === unit) return value.trim();
  const n = Number(m[1]);
  const next = from === "px" && unit === "rem" ? n / 16 : from === "rem" && unit === "px" ? n * 16
    : ["%", "vw", "vh"].includes(unit) ? Math.max(-100, Math.min(100, n)) : n;
  return `${Math.round(next * 1000) / 1000}${unit}`;
}

// Nudge numeric values in their current units. A step on a design token is
// explicit: use its numeric value; typing a token still keeps its link.
export function stepMeasurement(value: string, steps: number, options: StepOptions): string | null {
  const unitless = options.kind === "number" || options.kind === "angle" || options.kind === "turn" || options.kind === "integer";
  const step = (input: string): string | null => {
    const resolved = options.resolve?.(input) ?? input;
    const m = scalar.exec(resolved);
    if (!m) return null;
    const n = Number(m[1]);
    if (!Number.isFinite(n) || (unitless && m[2]) || (options.kind === "integer" && !Number.isInteger(n))) return null;
    const unit = unitless ? "" : m[2] ?? "px";
    const increment = options.kind === "angle" || options.kind === "turn" ? 5
      : options.kind === "number" || ["rem", "em", "ch"].includes(unit) ? 0.1 : 1;
    const lower = options.kind === "angle" ? -180 : options.kind === "integer" ? -9999 : options.allowNegative ? -Infinity : 0;
    const upper = options.kind === "angle" ? 180 : options.kind === "turn" ? 359 : options.kind === "integer" ? 9999 : options.kind === "number" ? 9.9 : Infinity;
    const next = Math.max(lower, Math.min(upper, n + steps * increment));
    const rounded = Math.round(next * 1000) / 1000;
    if ((rounded - n) * steps < 0) return null;
    return `${rounded}${unit}`;
  };
  const base = value.trim();
  if (!base) return (options.fallback ? step(options.fallback) : null) ?? step(options.kind === "number" ? "1.5" : "0");
  const parts = base.split(/\s+/);
  if (parts.length > (options.kind === "box" ? 4 : 1)) return null;
  const next = parts.map(step);
  return next.some((v) => v === null) ? null : next.join(" ");
}

export type RenderedElement = {
  path: string;
  width: number;
  height: number;
  values: Record<string, string>;
  hasBackgroundImage: boolean;
};

export function measureElement(element: Element, path: string, marginOnItem = false): RenderedElement | null {
  const css = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (!css || !element.getClientRects().length) return null;
  const margin = marginOnItem && element.parentElement
    ? element.ownerDocument.defaultView?.getComputedStyle(element.parentElement) ?? css : css;
  const equal = (a: string, b: string) => a === b ? a : "";
  const bound = element.getBoundingClientRect();
  // offset sizes describe the unrotated CSS border box. The scaled iframe is
  // presentation chrome, not a change to the authored size.
  const html = element as Partial<HTMLElement>;
  const width = html.offsetWidth ?? bound.width;
  const height = html.offsetHeight ?? bound.height;
  return {
    path,
    width,
    height,
    values: {
      gridTracks: element.classList.contains("is-adaptive-grid") ? css.gridTemplateColumns : "",
      boxWidth: css.width,
      boxHeight: css.height,
      position: css.position,
      offsetTop: css.top, offsetRight: css.right, offsetBottom: css.bottom, offsetLeft: css.left,
      zIndex: css.zIndex,
      minWidth: css.minWidth,
      maxWidth: css.maxWidth,
      minHeight: css.minHeight,
      maxHeight: css.maxHeight,
      padding: css.padding,
      margin: margin.margin,
      paddingTop: css.paddingTop, paddingRight: css.paddingRight,
      paddingBottom: css.paddingBottom, paddingLeft: css.paddingLeft,
      paddingX: equal(css.paddingLeft, css.paddingRight), paddingY: equal(css.paddingTop, css.paddingBottom),
      marginTop: margin.marginTop, marginRight: margin.marginRight,
      marginBottom: margin.marginBottom, marginLeft: margin.marginLeft,
      marginX: equal(margin.marginLeft, margin.marginRight), marginY: equal(margin.marginTop, margin.marginBottom),
      borderWidth: css.borderTopWidth,
      borderRadius: css.borderRadius,
      background: css.backgroundColor,
      color: css.color,
      fontFamily: css.fontFamily,
      fontSize: css.fontSize,
      fontWeight: css.fontWeight,
      lineHeight: css.lineHeight,
      letterSpacing: css.letterSpacing,
    },
    hasBackgroundImage: css.backgroundImage !== "none",
  };
}

export function sameMeasurement(a: RenderedElement | null, b: RenderedElement | null) {
  return a === b || !!(a && b && a.path === b.path && a.width === b.width && a.height === b.height &&
    a.hasBackgroundImage === b.hasBackgroundImage && Object.keys(a.values).every((p) => a.values[p] === b.values[p]));
}
