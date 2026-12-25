import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode, Doc } from "./doc";
import { beginDrag, endDrag } from "./dragEdit";
import { Icon } from "./icons";
import { inheritedStyle, styleKey, type Device } from "./styles";
import "./gradient-field.css";

const stops = [
  { colour: "gradientFrom", place: "gradientFromStop", at: 0 },
  { colour: "gradientVia", place: "gradientViaStop", at: 50 },
  { colour: "gradientTo", place: "gradientToStop", at: 100 },
] as const;
type Stop = (typeof stops)[number];
export const gradientKeys: readonly string[] = ["gradientType", ...stops.flatMap((stop) => [stop.colour, stop.place]), "gradientAngle"];

const labels = {
  en: { bar: "Colours of the gradient", names: { gradientFrom: "First colour", gradientVia: "Middle colour", gradientTo: "Last colour" },
    add: "Add a gradient", middle: "Add a middle colour", noMiddle: "Remove the middle colour", remove: "Remove the gradient" },
  fr: { bar: "Couleurs du dégradé", names: { gradientFrom: "Première couleur", gradientVia: "Couleur du milieu", gradientTo: "Dernière couleur" },
    add: "Ajouter un dégradé", middle: "Ajouter une couleur au milieu", noMiddle: "Retirer la couleur du milieu", remove: "Retirer le dégradé" },
} as const;

/** A gradient on a bar: drag its colours along it, and set the picked one below. */
export function GradientField({ idPrefix, device, values, colours, base, control, onChange }: {
  idPrefix: string; device: Device; values: Record<string, string | undefined>;
  colours: readonly { slug: string; value: string }[]; base: Doc["tokens"]["base"];
  /** The ordinary field of one setting. */
  control: (prop: string) => ReactNode;
  onChange: (changes: Record<string, string>) => void;
}) {
  const copy = labels[useText().locale];
  const bar = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<Stop["colour"]>("gradientFrom");
  const own = (prop: string) => values[styleKey(prop, device)] ?? "";
  const now = (prop: string) => own(prop) || inheritedStyle({ props: values } as DNode, prop, device);
  const hex = (slug: string) => colours.find((colour) => colour.slug === slug)?.value ?? "transparent";
  const shown = stops.filter((stop) => stop.colour !== "gradientVia" || now(stop.colour));
  const at = (stop: Stop) => { const place = Number(now(stop.place) || stop.at); return Number.isFinite(place) ? place : stop.at; };
  const set = (changes: Record<string, string>) => onChange(Object.fromEntries(Object.entries(changes).map(([prop, value]) => [styleKey(prop, device), value])));

  if (!stops.some((stop) => now(stop.colour))) {
    const from = base.background, to = colours.find((colour) => colour.slug !== from && colour.slug !== base.text)?.slug ?? base.text;
    return <button type="button" id={`${idPrefix}-${styleKey("gradientFrom", device)}`} className="gradient-add" onClick={() => set({ gradientFrom: from, gradientTo: to })}>
      <Icon name="gradient" size={15} /> {copy.add}
    </button>;
  }
  const active = shown.find((stop) => stop.colour === picked) ?? shown[0];
  /** A colour never passes its neighbour: the page would show a hard edge. */
  const move = (stop: Stop, place: number) => {
    const index = shown.indexOf(stop);
    const low = index ? at(shown[index - 1]) : 0, high = index + 1 < shown.length ? at(shown[index + 1]) : 100;
    const next = String(Math.round(Math.min(high, Math.max(low, place))));
    if (next !== String(at(stop))) set({ [stop.place]: next });
  };
  return <div className="gradient-field">
    <div ref={bar} className="gradient-bar" role="group" aria-label={copy.bar}
      style={{ "--gradient": `linear-gradient(90deg, ${shown.map((stop) => `${hex(now(stop.colour))} ${at(stop)}%`).join(", ")})` } as CSSProperties}>
      {shown.map((stop) => <span key={stop.colour} role="slider" tabIndex={0} data-stop={stop.colour} data-picked={stop === active || undefined}
        aria-label={copy.names[stop.colour]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={at(stop)} aria-valuetext={`${at(stop)} %`}
        title={copy.names[stop.colour]}
        style={{ insetInlineStart: `${at(stop)}%`, "--chip": hex(now(stop.colour)) } as CSSProperties}
        onFocus={() => setPicked(stop.colour)}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          setPicked(stop.colour);
          beginDrag();
        }}
        onPointerMove={(event) => {
          const box = bar.current?.getBoundingClientRect();
          if (box && event.currentTarget.hasPointerCapture(event.pointerId)) move(stop, (event.clientX - box.left) / box.width * 100);
        }}
        onLostPointerCapture={endDrag}
        onKeyDown={(event) => {
          const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
          if (!by) return;
          event.preventDefault();
          move(stop, at(stop) + by * (event.shiftKey ? 10 : 1));
        }} />)}
    </div>
    {control(active.colour)}
    {control(active.place)}
    {control("gradientType")}
    {now("gradientType") !== "radial" && control("gradientAngle")}
    <div className="gradient-actions">
      {shown.length < 3 ? <button type="button" className="link" onClick={() => {
        set({ gradientVia: now("gradientTo") || now("gradientFrom") });
        setPicked("gradientVia");
      }}>{copy.middle}</button> : own("gradientVia") && <button type="button" className="link" onClick={() => {
        set({ gradientVia: "", gradientViaStop: "" });
        setPicked("gradientFrom");
      }}>{copy.noMiddle}</button>}
      {stops.some((stop) => own(stop.colour)) && <button type="button" className="link"
        onClick={() => set(Object.fromEntries(gradientKeys.map((key) => [key, ""])))}>{copy.remove}</button>}
    </div>
  </div>;
}
