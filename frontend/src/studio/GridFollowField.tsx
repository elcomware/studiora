import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode, Doc } from "./doc";
import { gridFollowControl, updateGridFollow } from "./gridFollow";

const words = {
  en: {
    title: "Follow parent columns",
    active: "On desktop this grid uses its parent's column widths and gap. Tablet and phone keep their own layout. WordPress exports editable stacked groups.",
    blocked: "Needs one grid in a plain cell with a matching span and no custom desktop width or inset.",
    dormant: "Paused: the parent span or desktop box changed. Uncheck to remove this setting.",
  },
  fr: {
    title: "Suivre les colonnes parentes",
    active: "Sur ordinateur, cette grille reprend les largeurs et l’espacement de la grille parente. Sur tablette et téléphone, elle garde sa disposition. WordPress exporte des groupes empilés modifiables.",
    blocked: "La cellule doit contenir une seule grille, couvrir le même nombre de colonnes et ne pas avoir de largeur ou retrait personnalisé sur ordinateur.",
    dormant: "En pause : la cellule ou la disposition sur ordinateur a changé. Décochez pour supprimer ce réglage.",
  },
};

export function GridFollowField({ doc, path, node, latest, onChange }: {
  doc: Doc; path: string; node: DNode; latest: () => Doc | null; onChange: (doc: Doc) => void;
}) {
  const id = useId();
  const { locale } = useText();
  const copy = words[locale === "fr" ? "fr" : "en"];
  const status = gridFollowControl(doc, path);
  if (status === "hidden") return null;
  const hint = status === "eligible" ? copy.active : status === "dormant" ? copy.dormant : copy.blocked;
  return <div className="field">
    <label className="section-pricing-check">
      <input type="checkbox" aria-describedby={id} checked={node.props?.gridFollowParentColumns === "true"}
        disabled={status === "unavailable"} onChange={event => {
          const current = latest();
          if (!current) return;
          const next = updateGridFollow(current, path, node, event.target.checked);
          if (next !== current) onChange(next);
        }} />
      {copy.title}
    </label>
    <p className="muted small" id={id}>{hint}</p>
  </div>;
}
