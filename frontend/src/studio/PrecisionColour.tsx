import { useId, useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { hexToHsl, hexToRgb, hslToHex, normalHex, rgbToHex, type ColourChannels } from "./customColour";
import "./precision-colour.css";

type Format = "HEX" | "RGB" | "HSL";
const channels = (format: Format, hex: string): ColourChannels =>
  (format === "HSL" ? hexToHsl(hex) : hexToRgb(hex)).map(String) as ColourChannels;

export function PrecisionColour({ label, value, onApply, usePalette = false, keepFocusOnApply = false }: {
  label: string; value?: string; onApply: (hex: string) => void; usePalette?: boolean; keepFocusOnApply?: boolean;
}) {
  const fr = useText().locale === "fr";
  const id = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const selected = normalHex(value ?? "");
  const initial = selected ?? "#243347";
  const helpId = id + "-values";
  const selectedId = id + "-selected";
  const [open, setOpen] = useState(false);
  // Focus as the panel appears: a frame later, someone may have moved on.
  useLayoutEffect(() => { if (open) field.current?.focus(); }, [open]);
  const [format, setFormat] = useState<Format>("HEX");
  const [draft, setDraft] = useState(initial);
  const [parts, setParts] = useState<ColourChannels>(() => channels("RGB", initial));
  const [swatch, setSwatch] = useState(initial);
  const hex = format === "HEX" ? normalHex(draft) : format === "RGB" ? rgbToHex(parts) : hslToHex(parts);
  const action = fr ? "Couleur personnalisée" : "Custom colour";
  const sample = hex ?? swatch;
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
    setOpen(true);
  }
  function fill(hex: string, next = format) {
    setSwatch(hex);
    if (next === "HEX") setDraft(hex);
    else setParts(channels(next, hex));
  }
  function apply() {
    if (!hex) return;
    onApply(hex);
    if (keepFocusOnApply) setOpen(false);
    else close();
  }

  const labels = format === "RGB" ? (fr ? ["Rouge", "Vert", "Bleu"] : ["Red", "Green", "Blue"]) :
    fr ? ["Teinte (°)", "Saturation (%)", "Luminosité (%)"] : ["Hue (°)", "Saturation (%)", "Lightness (%)"];

  return <div className="precision-colour">
    <button ref={opener} type="button" className="precision-colour-open" aria-label={`${action}: ${label}`}
      aria-expanded={open} aria-controls={open ? id : undefined} aria-describedby={selected ? selectedId : undefined}
      onClick={open ? close : begin}>
      {selected && <span className="precision-colour-chip" aria-hidden="true" style={{ backgroundColor: selected }} />}
      <span>{action}…</span>
      {selected && <code id={selectedId} className="precision-colour-code">{selected}</code>}
    </button>
    {open && <div id={id} className="precision-colour-panel" onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
      if (event.key === "Enter" && event.target instanceof HTMLInputElement && event.target.type !== "color") {
        event.preventDefault(); event.stopPropagation(); apply();
      }
    }}>
      <div className="precision-colour-sample" data-testid="precision-colour-sample">
        <span className="precision-colour-chip" aria-hidden="true" style={{ backgroundColor: sample }} />
        <span>{!hex && (fr ? "Dernière valide · " : "Last valid · ")}<code>{sample}</code></span>
      </div>
      <div className="precision-colour-top">
        <label><span>{fr ? "Sélecteur" : "Picker"}</span>
          <input type="color" value={sample} onChange={e => fill(e.target.value)} /></label>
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
      <small id={helpId} className="precision-colour-help" role={hex ? undefined : "status"}>{valuesHelp}</small>
      {usePalette && <small className="muted">{fr ? "Réutilise ou ajoute cette teinte à la palette." : "Reuses or adds this shade to the project palette."}</small>}
      <div className="precision-colour-actions">
        <button type="button" onClick={close}>{fr ? "Annuler" : "Cancel"}</button>
        <button type="button" className="primary" disabled={!hex} onClick={apply}>
          {fr ? "Appliquer la couleur" : "Apply colour"}
        </button>
      </div>
    </div>}
  </div>;
}
