import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { SettingHelp } from "./SettingHelp";
import { PaidNote } from "./PaidNote";
import { usePaidTools } from "./paidTools";
import { PrecisionColour } from "./PrecisionColour";
import { colourToken } from "./customColour";
import { type Doc, updateSite } from "./doc";

function luminance(hex: string) {
  return [0.2126, 0.7152, 0.0722].reduce((total, weight, i) => {
    const channel = Number.parseInt(hex.slice(i * 2 + 1, i * 2 + 3), 16) / 255;
    return total + weight * (channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
  }, 0);
}

export function SiteScrollbarSettings({ doc, onChange }: { doc: Doc; onChange: (doc: Doc) => void }) {
  const { locale } = useText();
  const fr = locale === "fr";
  const tools = usePaidTools(), closed = tools.state !== "open";
  const id = useId();
  const colors = doc.tokens.colors ?? [];
  const configured = doc.site?.scrollbar;
  const label = fr ? "Barre de défilement du site" : "Website scrollbar";
  const thumb = colors.find(c => c.slug === configured?.thumb);
  const track = colors.find(c => c.slug === configured?.track);
  const a = thumb ? luminance(thumb.value) : 0, b = track ? luminance(track.value) : 0;
  const lowContrast = thumb && track && (Math.max(a, b) + .05) / (Math.min(a, b) + .05) < 3;

  function select(part: "thumb" | "track", slug: string, source = doc) {
    const pair = { ...configured, [part]: slug || undefined };
    const scrollbar = pair.thumb || pair.track ? pair : undefined;
    const next = updateSite(source, { scrollbar });
    // Browser recovery and autosave need the same guard before the Go save.
    onChange(scrollbar ? { ...next, schema: Math.max(next.schema, 22) } : next);
  }

  if (tools.state === "hidden" && !configured) return null;
  return <section aria-labelledby={id}>
    <SettingHelp label={fr ? "Aide sur la barre de défilement" : "Website scrollbar help"} help={fr
      ? "Choisissez les deux couleurs de la palette. L’éditeur, la largeur et les réglages d’accessibilité du navigateur ne changent pas."
      : "Choose both palette colours. This leaves the editor, scrollbar width and browser accessibility settings unchanged."}>
      <h4 id={id}>{label}</h4>
    </SettingHelp>
    {closed && configured && <div className="field"><button type="button" className="small" onClick={() => onChange(updateSite(doc, { scrollbar: undefined }))}>{fr ? "Revenir à la barre du navigateur" : "Use the browser's scrollbar"}</button></div>}
    <PaidNote tool="scrollbar" />
    {!closed && (["thumb", "track"] as const).map(part => {
      const name = part === "thumb"
        ? (fr ? "Couleur du curseur" : "Scrollbar thumb colour")
        : (fr ? "Couleur de la piste" : "Scrollbar track colour");
      return <div key={part} className="field compact">
        <label htmlFor={`${id}-${part}`}>{name}</label>
        <select id={`${id}-${part}`} value={configured?.[part] ?? ""} onChange={e => select(part, e.target.value)}>
          <option value="">{fr ? "Par défaut" : "Browser default"}</option>
          {colors.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <PrecisionColour label={name} value={(part === "thumb" ? thumb : track)?.value}
          usePalette onApply={hex => {
            const picked = colourToken(doc, hex);
            if (picked && picked.slug !== configured?.[part]) select(part, picked.slug, picked.doc);
          }} />
      </div>;
    })}
    {lowContrast && <small role="status">{fr
      ? "Contraste insuffisant. Le site utilise la barre de défilement du navigateur."
      : "These colours have too little contrast. The site will use the browser scrollbar."}</small>}
  </section>;
}
