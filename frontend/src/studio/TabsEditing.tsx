import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { getNode, parentOf, type DNode, type Doc } from "./doc";
import { NamedItemList } from "./NamedItemList";
import { addItem, firstTab, moveItem, nameItem, openFirst, removeItem } from "./namedItems";

const words = {
  en: {
    title: "Tabs", name: (n: number) => `Name of tab ${n}`, add: "Add tab", first: "Open first",
    earlier: (name: string) => `Move ${name} earlier`, later: (name: string) => `Move ${name} later`, remove: (name: string) => `Remove ${name}`,
    hint: "Click a tab on the page to work on what is in it.", confirm: (name: string) => `Remove ${name} and everything in it?`, keep: "Keep it", drop: "Remove tab", all: "All tabs…",
  },
  fr: {
    title: "Onglets", name: (n: number) => `Nom de l’onglet ${n}`, add: "Ajouter un onglet", first: "Ouvert en premier",
    earlier: (name: string) => `Déplacer ${name} avant`, later: (name: string) => `Déplacer ${name} après`, remove: (name: string) => `Supprimer ${name}`,
    hint: "Cliquez sur un onglet de la page pour modifier son contenu.", confirm: (name: string) => `Supprimer ${name} et tout son contenu ?`, keep: "Conserver", drop: "Supprimer l’onglet", all: "Tous les onglets…",
  },
};

export function TabsEditing({ path, node, latest, onChange, onSelect }: {
  path: string; node: DNode; latest: () => Doc | null; onChange: (doc: Doc, select?: string) => void; onSelect: (path: string) => void;
}) {
  const id = useId();
  const { locale } = useText();
  const copy = words[locale === "fr" ? "fr" : "en"];
  if (node.type === "tab") return <div className="field"><button type="button" className="small" onClick={() => onSelect(parentOf(path))}>{copy.all}</button></div>;
  const tabs = node.children ?? [];
  const edit = (change: (doc: Doc) => Doc | null) => {
    const current = latest();
    if (!current || getNode(current, path)?.type !== "tabs") return;
    const next = change(current);
    if (next && next !== current) onChange(next, path);
  };
  return <fieldset className="named-items" aria-describedby={id}>
    <legend>{copy.title}</legend>
    <NamedItemList items={tabs} least={1} copy={copy} onAdd={() => edit((doc) => addItem(doc, path, "tab"))}
      onName={(index, name) => edit((doc) => nameItem(doc, path, index, name))}
      onMove={(index, delta) => edit((doc) => moveItem(doc, path, index, delta))}
      onRemove={(index) => edit((doc) => removeItem(doc, path, index))} />
    <p className="muted small" id={id}>{copy.hint}</p>
    <div className="field">
      <label htmlFor={`${id}-first`}>{copy.first}</label>
      <select id={`${id}-first`} value={firstTab(node)} onChange={(event) => { const index = Number(event.target.value); edit((doc) => openFirst(doc, path, index)); }}>
        {tabs.map((tab, index) => <option key={index} value={index}>{tab.props?.text}</option>)}
      </select>
    </div>
  </fieldset>;
}
