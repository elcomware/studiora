import { useId, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { getNode, setProp, type DNode, type Doc } from "./doc";

const textLimit = (value: string, length: number) =>
  Array.from(value.replace(/\p{Cc}/gu, "")).slice(0, length).join("");

export default function PublishedPageListFields({ node, path, latest, onChange }: {
  node: DNode; path: string; latest: () => Doc | null; onChange: (doc: Doc) => void;
}) {
  const fr = useText().locale === "fr";
  const id = useId();
  const values = node.props ?? {};
  const change = (key: string, value: string) => {
    const doc = latest();
    if (!doc || getNode(doc, path)?.type !== node.type) return;
    let next = setProp(doc, path, key, value);
    if (key === "pageListBadge" && !value) next = setProp(next, path, "pageListBadgePosition", "");
    if (next !== doc) onChange(next);
  };
  const field = (key: string, label: string, control: (fieldId: string) => ReactNode) => (
    <div className="field compact"><label htmlFor={id + key}>{label}</label>{control(id + key)}</div>
  );
  return <>
    <p className="muted small">{fr
      ? "Seules les autres pages publiées dans la langue de cette page apparaissent ici. La liste est exportée uniquement en HTML statique."
      : "Lists other published pages in this page’s language. Only Static HTML exports this list."}</p>
    {field("order", fr ? "Ordre" : "Order", key =>
      <select id={key} value={values.pageListOrder || "project"} onChange={e => change("pageListOrder", e.target.value)}>
        <option value="project">{fr ? "Ordre du projet" : "Project order"}</option>
        <option value="title">{fr ? "Par titre" : "By title"}</option>
      </select>)}
    {field("limit", fr ? "Nombre maximal de pages" : "Maximum pages", key =>
      <select id={key} value={values.pageListLimit || "6"} onChange={e => change("pageListLimit", e.target.value)}>
        {Array.from({ length: 24 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
      </select>)}
    <div className="field compact"><label className="section-pricing-check">
      <input type="checkbox" checked={values.pageListHome === "true"} onChange={e => change("pageListHome", e.target.checked ? "true" : "")} />
      {fr ? "Inclure l’accueil" : "Include the home page"}
    </label></div>
    {field("badge", fr ? "Badge de l’élément" : "Item badge", key =>
      <input id={key} value={values.pageListBadge ?? ""} onChange={e => {
        const value = textLimit(e.target.value, 40);
        change("pageListBadge", value.trim() ? value : "");
      }} />)}
    {!!values.pageListBadge && field("badge-position", fr ? "Position du badge" : "Badge position", key =>
      <select id={key} value={values.pageListBadgePosition || "after"} onChange={e => change("pageListBadgePosition", e.target.value)}>
        <option value="before">{fr ? "Avant le titre" : "Before the title"}</option>
        <option value="after">{fr ? "Après le titre" : "After the title"}</option>
      </select>)}
    {field("empty", fr ? "Message si la liste est vide" : "Empty list message", key =>
      <input id={key} value={values.pageListEmpty ?? ""} onChange={e => change("pageListEmpty", textLimit(e.target.value, 160))} />)}
  </>;
}
