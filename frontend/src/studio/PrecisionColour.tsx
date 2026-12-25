import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ColourPlane } from "./ColourPlane";
import { Icon } from "./icons";
import { hexToHsl, hexToRgb, hslToHex, normalColour, normalHex, opacityOf, rgbToHex, withOpacity, type ColourChannels } from "./customColour";
import "./precision-colour.css";

type Format = "HEX" | "RGB" | "HSL";
const channels = (format: Format, hex: string): ColourChannels =>
  (format === "HSL" ? hexToHsl(hex) : hexToRgb(hex)).map(String) as ColourChannels;

const chip = (colour: string) => ({ "aria-hidden": true, ...(opacityOf(colour) < 100
  ? { "data-see-through": "", style: { "--chip": colour } as CSSProperties } : { style: { backgroundColor: colour } }) });

/** The site's colours, offered before one's own. */
export type ColourPalette = {
  id: string;
  /** The picked colour, "" for the default. */
  slug: string;
  colours: readonly { slug: string; name: string; value: string }[];
  /** What the default is called, such as "Default" or "From All: Navy". */
  standard: string;
  /** The default is known to be no colour at all. */
  bare?: boolean;
  onPick: (slug: string) => void;
};

export function PrecisionColour({ label, value, onApply, usePalette = false, keepFocusOnApply = false, withAlpha = false, palette }: {
  label: string; value?: string; onApply: (hex: string) => void; usePalette?: boolean; keepFocusOnApply?: boolean;
  /** Offer opacity; the applied value is then #rrggbbaa below 100%. */
  withAlpha?: boolean;
  /** Makes the control one field: the picked colour, opening the palette. */
  palette?: ColourPalette;
}) {
  const fr = useText().locale === "fr";
  const id = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const selected = normalColour(value ?? "");
  const initial = selected?.slice(0, 7) ?? "#243347";
  const helpId = id + "-values";
  const selectedId = id + "-selected";
  const [open, setOpen] = useState(false);
  // Focus as the panel appears: a frame later, someone may have moved on.
  useLayoutEffect(() => { if (open) field.current?.focus(); }, [open]);
  const [format, setFormat] = useState<Format>("HEX");
  const [draft, setDraft] = useState(initial);
  const [parts, setParts] = useState<ColourChannels>(() => channels("RGB", initial));
  const [swatch, setSwatch] = useState(initial);
  const [opacity, setOpacity] = useState("100");
  const alphaValid = !withAlpha || /^\d{1,3}$/.test(opacity) && Number(opacity) <= 100;
  const hex = format === "HEX" ? normalHex(draft) : format === "RGB" ? rgbToHex(parts) : hslToHex(parts);
  const action = fr ? "Couleur personnalisée" : "Custom colour";
  const sample = hex ?? swatch;
  const picked = palette?.colours.find((colour) => colour.slug === palette.slug);
  const pickedName = picked?.name ?? palette?.standard ?? "";
  const shown = withAlpha && alphaValid ? withOpacity(sample, Number(opacity)) : sample;
  const valuesHelp = format === "HEX"
    ? fr ? "Saisissez un code hexadécimal, par exemple #243347 (3 ou 6 chiffres)."
      : hex ? "Use # followed by three or six hex digits." : "Enter a hex code, for example #243347 (three or six hex digits)."
    : format === "RGB"
      ? fr ? "Chaque valeur doit être un entier de 0 à 255." : "Use whole numbers from 0 to 255."
      : fr ? "Teinte : 0–360°. Saturation et luminosité : 0–100 %." : "Hue: 0–360°. Saturation and lightness: 0–100%.";
  function close() { setOpen(false); opener.current?.focus(); }
  function begin() {
    setFormat("HEX");
    setDraft(initial);
    setSwatch(initial);
    setOpacity(String(opacityOf(selected ?? "")));
    setOpen(true);
  }
  function fill(hex: string, next = format) {
    setSwatch(hex);
    if (next === "HEX") setDraft(hex);
    else setParts(channels(next, hex));
  }
  function apply() {
    if (!hex || !alphaValid) return;
    onApply(withAlpha ? withOpacity(hex, Number(opacity)) : hex);
    if (keepFocusOnApply) setOpen(false);
    else close();
  }

  const labels = format === "RGB" ? (fr ? ["Rouge", "Vert", "Bleu"] : ["Red", "Green", "Blue"]) :
    fr ? ["Teinte (°)", "Saturation (%)", "Luminosité (%)"] : ["Hue (°)", "Saturation (%)", "Lightness (%)"];

  return <div className="precision-colour">
    {palette ? <button ref={opener} id={palette.id} type="button" className="colour-field" value={palette.slug} data-default={!picked || undefined}
      aria-label={`${label}: ${pickedName}`} title={selected ? `${pickedName} (${selected})` : pickedName} aria-description={selected}
      aria-expanded={open} aria-controls={open ? id : undefined} onClick={open ? close : begin}>
      <span className="precision-colour-chip" {...(selected ? chip(selected) : { "aria-hidden": true, "data-bare": palette.bare || undefined })} />
      <span className="colour-field-name">{pickedName}</span>
      {selected && opacityOf(selected) < 100 && !pickedName.includes("%") && <small>{opacityOf(selected)}%</small>}
      <Icon name="forward" size={11} />
    </button> : <button ref={opener} type="button" className="precision-colour-open" aria-label={`${action}: ${label}`}
      aria-expanded={open} aria-controls={open ? id : undefined} aria-describedby={selected ? selectedId : undefined}
      onClick={open ? close : begin}>
      {selected && <span className="precision-colour-chip" {...chip(selected)} />}
      <span>{action}…</span>
      {selected && <code id={selectedId} className="precision-colour-code">{selected}</code>}
    </button>}
    {open && <div id={id} className="precision-colour-panel" onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
      if (event.key === "Enter" && event.target instanceof HTMLInputElement && !["color", "range"].includes(event.target.type)) {
        event.preventDefault(); event.stopPropagation(); apply();
      }
    }}>
      {palette && <>
        <strong className="precision-colour-title">{fr ? "Couleurs du site" : "Site colours"}</strong>
        <div className="colour-swatches" role="group" aria-label={fr ? "Couleurs du site" : "Site colours"}>
          <button type="button" className="colour-swatch" data-none="" aria-pressed={!palette.slug} aria-label={palette.standard} title={palette.standard}
            onClick={() => palette.onPick("")}><Icon name="undo" size={14} /></button>
          {palette.colours.map((colour) => <button key={colour.slug} type="button" className="colour-swatch" data-colour={colour.slug}
            aria-pressed={colour.slug === palette.slug} aria-label={colour.name} title={`${colour.name} (${colour.value})`}
            style={{ "--chip": colour.value } as CSSProperties}
            onClick={() => { fill(normalColour(colour.value)?.slice(0, 7) ?? sample); setOpacity(String(opacityOf(colour.value))); palette.onPick(colour.slug); }} />)}
        </div>
        <strong className="precision-colour-title">{fr ? "Votre propre couleur" : "Your own colour"}</strong>
      </>}
      <ColourPlane value={sample} onChange={fill} />
      <div className="precision-colour-top">
      <div className="precision-colour-sample" data-testid="precision-colour-sample">
        <span className="precision-colour-chip" {...chip(shown)} />
        <span>{!hex && (fr ? "Dernière valide · " : "Last valid · ")}<code>{shown}</code></span>
      </div>
        <label><span>Format</span>
          <select value={format} onChange={event => {
            const next = event.target.value as Format;
            setFormat(next);
            fill(sample, next);
          }}>
            <option>HEX</option><option>RGB</option><option>HSL</option>
          </select>
        </label>
      </div>
      {format === "HEX" ? <label><span>{fr ? "Code hexadécimal" : "Hex code"}</span>
        <input ref={field} value={draft} maxLength={12} spellCheck={false} autoComplete="off" placeholder="#243347"
          aria-invalid={!hex || undefined} aria-describedby={helpId}
          onChange={event => {
            setDraft(event.target.value);
            const next = normalHex(event.target.value);
            if (next) setSwatch(next);
          }} /></label> :
        <div className="precision-colour-channels">
          {labels.map((name, index) => <label key={name}><span>{name}</span>
            <input ref={index === 0 ? field : undefined} type="number" min={0} step={format === "RGB" ? 1 : "any"}
              max={format === "RGB" ? 255 : index ? 100 : 360} value={parts[index] ?? ""} aria-describedby={helpId}
              onChange={event => {
                const next = [...parts] as ColourChannels;
                next[index] = event.target.value;
                setParts(next);
                const candidate = (format === "RGB" ? rgbToHex : hslToHex)(next);
                if (candidate) setSwatch(candidate);
              }} /></label>)}
        </div>}
      {withAlpha && <div className="precision-colour-opacity" role="group" aria-label={fr ? "Opacité" : "Opacity"}>
        <label htmlFor={id + "-opacity"}><span>{fr ? "Opacité (%)" : "Opacity (%)"}</span></label>
        <input type="range" min={0} max={100} step={1} value={alphaValid ? opacity : 100} aria-label={fr ? "Opacité (curseur)" : "Opacity slider"}
          onChange={event => setOpacity(event.target.value)} />
        <input id={id + "-opacity"} type="number" min={0} max={100} step={1} value={opacity} aria-invalid={!alphaValid || undefined}
          onChange={event => setOpacity(event.target.value)} />
      </div>}
      <small id={helpId} className="precision-colour-help" role={hex ? undefined : "status"}>{valuesHelp}</small>
      {usePalette && <small className="muted">{fr ? "Réutilise ou ajoute cette teinte à la palette." : "Reuses or adds this shade to the project palette."}</small>}
      <div className="precision-colour-actions">
        <button type="button" onClick={close}>{fr ? "Annuler" : "Cancel"}</button>
        <button type="button" className="primary" disabled={!hex || !alphaValid} onClick={apply}>
          {fr ? "Appliquer la couleur" : "Apply colour"}
        </button>
      </div>
    </div>}
  </div>;
}
