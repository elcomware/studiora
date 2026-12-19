import { useId, useRef, useState } from "react";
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
  const focusField = () => requestAnimationFrame(() => field.current?.focus());
  const initial = normalHex(value ?? "") ?? "#243347";
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<Format>("HEX");
  const [draft, setDraft] = useState(initial);
  const [parts, setParts] = useState<ColourChannels>(() => channels("RGB", initial));
  const [swatch, setSwatch] = useState(initial);
  const hex = format === "HEX" ? normalHex(draft) : format === "RGB" ? rgbToHex(parts) : hslToHex(parts);
  const action = fr ? "Couleur personnalisée" : "Custom colour";
  function close() { setOpen(false); opener.current?.focus(); }
  function begin() {
    setFormat("HEX");
    setDraft(initial);
    setSwatch(initial);
    setOpen(true);
    focusField();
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
      aria-expanded={open} aria-controls={open ? id : undefined} onClick={open ? close : begin}>
      {value && normalHex(value) && <span aria-hidden="true" style={{ backgroundColor: value }} />}
      {action}…
    </button>
    {open && <div id={id} className="precision-colour-panel" onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
      if (event.key === "Enter" && event.target instanceof HTMLInputElement && event.target.type !== "color") {
        event.preventDefault(); event.stopPropagation(); apply();
      }
    }}>
      <div className="precision-colour-top">
        <label><span>{fr ? "Sélecteur" : "Picker"}</span>
          <input type="color" value={hex ?? swatch} onChange={e => fill(e.target.value)} /></label>
        <label><span>Format</span>
          <select value={format} onChange={event => {
            const next = event.target.value as Format;
            setFormat(next);
            fill(hex ?? swatch, next);
            focusField();
          }}>
            <option>HEX</option><option>RGB</option><option>HSL</option>
          </select>
        </label>
      </div>
      {format === "HEX" ? <label><span>{fr ? "Code hexadécimal" : "Hex code"}</span>
        <input ref={field} value={draft} maxLength={12} spellCheck={false} autoComplete="off" placeholder="#243347"
          aria-invalid={!hex || undefined}
          onChange={event => {
            setDraft(event.target.value);
            const next = normalHex(event.target.value);
            if (next) setSwatch(next);
          }} /></label> :
        <div className="precision-colour-channels">
          {labels.map((name, index) => <label key={name}><span>{name}</span>
            <input ref={index === 0 ? field : undefined} type="number" min={0} step={format === "RGB" ? 1 : "any"}
              max={format === "RGB" ? 255 : index ? 100 : 360} value={parts[index] ?? ""}
              onChange={event => {
                const next = [...parts] as ColourChannels;
                next[index] = event.target.value;
                setParts(next);
                const candidate = (format === "RGB" ? rgbToHex : hslToHex)(next);
                if (candidate) setSwatch(candidate);
              }} /></label>)}
        </div>}
      {usePalette && <small className="muted">{fr ? "Réutilise ou ajoute cette teinte à la palette." : "Reuses or adds this shade to the project palette."}</small>}
      {!hex && <small role="status">{fr ? "Vérifiez les valeurs de couleur." : "Check the colour values."}</small>}
      <div className="precision-colour-actions">
        <button type="button" onClick={close}>{fr ? "Annuler" : "Cancel"}</button>
        <button type="button" className="primary" disabled={!hex} onClick={apply}>
          {fr ? "Appliquer la couleur" : "Apply colour"}
        </button>
      </div>
    </div>}
  </div>;
}
