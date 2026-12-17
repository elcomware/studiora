import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode } from "./doc";
import { allowsInlineList } from "./listLayout";

const words = {
  en: { label: "Inline list separator", choices: ["Native markers", "Dot", "Vertical bar", "Slash"],
    unavailable: "Inline separators are for flat bulleted lists.", columns: "Disable inline separators to change columns." },
  fr: { label: "Séparateur de liste en ligne", choices: ["Marqueurs natifs", "Point médian", "Barre verticale", "Barre oblique"],
    unavailable: "Les séparateurs en ligne sont réservés aux listes à puces non imbriquées.",
    columns: "Désactivez les séparateurs en ligne pour modifier les colonnes." },
} as const;

export function InlineListField({ node, active, onChange }: {
  node: DNode; active: boolean; onChange: (value: string) => void;
}) {
  const { locale } = useText();
  const labels = words[locale];
  const id = useId();
  if (!allowsInlineList(node)) return <p className="muted small">{labels.unavailable}</p>;
  return <>
    <div className="field compact">
      <label htmlFor={id}>{labels.label}</label>
      <select id={id} value={node.props?.listInlineSeparator ?? ""} onChange={event => onChange(event.target.value)}>
        {["", "dot", "bar", "slash"].map((value, i) => <option key={value} value={value}>{labels.choices[i]}</option>)}
      </select>
    </div>
    {active && <p className="muted small">{labels.columns}</p>}
  </>;
}
