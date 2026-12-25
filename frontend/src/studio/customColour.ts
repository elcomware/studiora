import type { Doc } from "./doc";

export type ColourChannels = [string, string, string];

export function normalHex(value: string): string | undefined {
  const hex = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(hex)) return hex;
  if (/^#[0-9a-f]{3}$/.test(hex)) return "#" + Array.from(hex.slice(1), d => d + d).join("");
  return undefined;
}

/** A palette colour may also carry opacity as #rrggbbaa. */
export function normalColour(value: string): string | undefined {
  const hex = value.trim().toLowerCase();
  if (/^#[0-9a-f]{8}$/.test(hex)) return withOpacity(hex.slice(0, 7), opacityOf(hex));
  return normalHex(value);
}

/** Whole percentage; an opaque colour is 100. */
export function opacityOf(value: string): number {
  return /^#[0-9a-f]{8}$/i.test(value) ? Math.round(parseInt(value.slice(7), 16) / 2.55) : 100;
}

/** Fully opaque colours keep the plain six digits every project understands. */
export function withOpacity(hex: string, percent: number): string {
  if (percent >= 100) return hex;
  return hex + Math.round(Math.max(0, percent) * 255 / 100).toString(16).padStart(2, "0");
}

/** The part <input type="color"> can show. */
export const opaquePart = (value: string) => normalColour(value)?.slice(0, 7) ?? value;

const hexOf = (values: readonly number[]) => "#" + values.map(n => Math.round(n).toString(16).padStart(2, "0")).join("");

export function rgbToHex(values: ColourChannels): string | undefined {
  if (!values.every(value => /^\d{1,3}$/.test(value) && Number(value) <= 255)) return undefined;
  return hexOf(values.map(Number));
}

export function hslToHex(values: ColourChannels): string | undefined {
  if (!values.every((value, i) => /^\d+(\.\d+)?$/.test(value) && Number(value) <= (i ? 100 : 360))) return undefined;
  const [h, sat, light] = values.map(Number);
  const s = sat / 100, l = light / 100, a = s * Math.min(l, 1 - l);
  const rgb = [0, 8, 4].map(n => {
    const k = (n + h / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  });
  return hexOf(rgb);
}

export function hexToRgb(hex: string): [number, number, number] {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

export function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map(n => n / 255);
  const min = Math.min(r, g, b), max = Math.max(r, g, b), delta = max - min;
  const l = (min + max) / 2;
  const s = delta ? delta / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !delta ? 0 : max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return [((h * 60 + 360) % 360), s * 100, l * 100].map(n => Math.round(n * 100) / 100) as [number, number, number];
}

/** Hue in degrees; strength and brightness from 0 to 1. */
export function hexToHsv(hex: string): [number, number, number] {
  const values = hexToRgb(hex), max = Math.max(...values), min = Math.min(...values);
  return [hexToHsl(hex)[0], max ? (max - min) / max : 0, max / 255];
}

export function hsvToHex([hue, strength, brightness]: readonly [number, number, number]): string {
  return hexOf([5, 3, 1].map((n) => {
    const k = (n + hue / 60) % 6;
    return 255 * brightness * (1 - strength * Math.max(0, Math.min(k, 4 - k, 1)));
  }));
}

/** The persisted style remains a regular palette reference. Selecting a
 * custom colour does not edit any existing token, or require a new schema. */
export function precisePaletteEntry(colors: Readonly<NonNullable<Doc["tokens"]["colors"]>>, value: string) {
  const hex = normalColour(value);
  if (!hex) return undefined;
  const existing = colors.find(c => c.value.toLowerCase() === hex);
  if (existing) return { entry: existing, added: false };
  const base = "custom-" + hex.slice(1);
  let slug = base;
  for (let i = 2; colors.some(c => c.slug === slug); i++) slug = base + "-" + i;
  return { entry: { slug, name: hex.length > 7 ? `${hex.slice(0, 7)} · ${opacityOf(hex)}%` : hex, value: hex }, added: true };
}

export function colourToken(doc: Doc, value: string): { doc: Doc; slug: string } | undefined {
  const colors = doc.tokens.colors ?? [];
  const picked = precisePaletteEntry(colors, value);
  if (!picked) return undefined;
  return { doc: picked.added ? { ...doc, tokens: { ...doc.tokens, colors: [...colors, picked.entry] } } : doc, slug: picked.entry.slug };
}
