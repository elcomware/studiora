import { useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { WordStyle, WordTokens } from "./wordStyle";

const words = {
  en: { title: "Font of the selected words", font: "Font", size: "Size", weight: "Weight", same: "Same as the text", apply: "Apply", clear: "Clear", hint: "Select some words first." },
  fr: { title: "Police des mots sélectionnés", font: "Police", size: "Taille", weight: "Graisse", same: "Comme le texte", apply: "Appliquer", clear: "Effacer", hint: "Sélectionnez d’abord des mots." },
};

// The font, size and weight of some words inside a text.
export default function WordStyleForm({ tokens, onApply, onClear, onCancel }: {
  tokens: WordTokens; onApply: (style: WordStyle) => void; onClear: () => void; onCancel: () => void;
}) {
  const { text, locale } = useText();
  const copy = words[locale];
  const [style, setStyle] = useState<WordStyle>({});
  const choice = (key: keyof WordStyle, options: readonly { slug: string; name: string }[]) =>
    <label>{copy[key]}
      <select aria-label={copy[key]} value={style[key] ?? ""} onChange={(event) => setStyle({ ...style, [key]: event.target.value || undefined })}>
        <option value="">{copy.same}</option>
        {options.map((option) => <option key={option.slug} value={option.slug}>{option.name}</option>)}
      </select>
    </label>;
  return <div className="rich-link word-style" role="group" aria-label={copy.title}>
    {choice("font", tokens.fonts)}
    {choice("size", tokens.sizes)}
    {choice("weight", ["100", "200", "300", "400", "500", "600", "700", "800", "900"].map((slug) => ({ slug, name: slug })))}
    <button type="button" className="primary" title={copy.hint} disabled={!Object.values(style).some(Boolean)} onClick={() => onApply(style)}>{copy.apply}</button>
    <button type="button" onClick={onClear}>{copy.clear}</button>
    <button type="button" onClick={onCancel}>{text("common.cancel")}</button>
  </div>;
}
