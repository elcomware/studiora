import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { updateTokens, type Doc } from "./doc";

export function BackToTopSettings({ doc, onChange }: { doc: Doc; onChange: (doc: Doc) => void }) {
  const id = useId();
  const fr = useText().locale === "fr";
  const selected = doc.tokens.scrollToTop ? doc.tokens.scrollToTopStyle || "circle" : "off";
  return <div className="field compact">
    <label htmlFor={id}>{fr ? "Bouton de retour en haut" : "Back-to-top button"}</label>
    <select id={id} value={selected} onChange={(ev) => {
      const choice = ev.target.value;
      const next = updateTokens(doc, (tokens) => {
        if (choice === "off") delete tokens.scrollToTop;
        else tokens.scrollToTop = true;
        if (choice === "rounded-square" || choice === "outline") tokens.scrollToTopStyle = choice;
        else if (choice === "circle") delete tokens.scrollToTopStyle;
        // Turning the control off preserves the last style for the quick ribbon toggle.
      });
      onChange(next.tokens.scrollToTopStyle ? { ...next, schema: Math.max(next.schema, 26) } : next);
    }}>
      <option value="off">{fr ? "Masqué" : "Hidden"}</option>
      <option value="circle">{fr ? "Cercle plein" : "Filled circle"}</option>
      <option value="rounded-square">{fr ? "Carré arrondi" : "Rounded square"}</option>
      <option value="outline">{fr ? "Cercle avec contour" : "Outlined circle"}</option>
    </select>
  </div>;
}
