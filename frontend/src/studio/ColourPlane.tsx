import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { hexToHsv, hsvToHex } from "./customColour";

const labels = {
  en: { shade: "Shade", hue: "Hue", hint: "Left and Right change the strength, Up and Down the brightness.", value: (s: number, v: number) => `Strength ${s}%, brightness ${v}%` },
  fr: { shade: "Nuance", hue: "Teinte", hint: "Gauche et Droite changent l’intensité, Haut et Bas la clarté.", value: (s: number, v: number) => `Intensité ${s} %, clarté ${v} %` },
} as const;
const within = (n: number) => Math.min(1, Math.max(0, n));

/** The shades of one hue on a field, with the hue on a bar below. */
export function ColourPlane({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const copy = labels[useText().locale];
  // Grey has no hue and black no strength: keep the last ones, or the marker
  // would jump away while it is dragged along an edge.
  const last = useRef({ hex: "", hsv: [0, 0, 0] as [number, number, number] });
  if (last.current.hex !== value) {
    const [h, s, v] = hexToHsv(value), [oldHue, oldStrength] = last.current.hsv;
    last.current = { hex: value, hsv: [s && v ? h : oldHue, v ? s : oldStrength, v] };
  }
  const [hue, strength, brightness] = last.current.hsv;
  // A new hue for a grey keeps the same colour, so nothing else would redraw.
  const [, redraw] = useState(0);
  const set = (h: number, s: number, v: number) => {
    const hex = hsvToHex([h, within(s), within(v)]);
    last.current = { hex, hsv: [h, within(s), within(v)] };
    redraw((n) => n + 1);
    onChange(hex);
  };
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    set(hue, (event.clientX - box.left) / box.width, 1 - (event.clientY - box.top) / box.height);
  };
  return <>
    <div className="colour-plane" role="slider" tabIndex={0} aria-label={copy.shade} aria-description={copy.hint}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(strength * 100)}
      aria-valuetext={`${value}. ${copy.value(Math.round(strength * 100), Math.round(brightness * 100))}`}
      style={{ "--hue": `hsl(${hue} 100% 50%)` } as CSSProperties}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event); }}
      onKeyDown={(event) => {
        const by = event.shiftKey ? .1 : .02;
        const move = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, by], ArrowDown: [0, -by] }[event.key];
        if (!move) return;
        event.preventDefault();
        set(hue, strength + move[0], brightness + move[1]);
      }}>
      <span style={{ insetInlineStart: `${strength * 100}%`, insetBlockStart: `${(1 - brightness) * 100}%`, backgroundColor: value }} />
    </div>
    <input className="colour-hue" type="range" min={0} max={359} step={1} value={Math.round(hue) % 360} aria-label={copy.hue}
      onChange={(event) => set(Number(event.target.value), strength, brightness)} />
  </>;
}
