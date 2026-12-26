import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { PaidNote } from "./PaidNote";
import { usePaidTools } from "./paidTools";
import { getNode, parentOf, type DNode, type Doc } from "./doc";
import { Icon } from "./icons";
import { ItemName, ItemRows } from "./ItemRows";
import { addItem, copyItem, firstTab, moveItem, nameItem, openFirst, removeItem } from "./namedItems";

const words = {
  en: {
    title: "Tabs", name: (n: number) => `Name of tab ${n}`, add: "Add tab", first: "Open first", short: "Name", inside: "Edit what is in it",
    hint: "Click a tab on the page to work on what is in it.", confirm: (name: string) => `Remove ${name} and everything in it?`, drop: "Remove tab", all: "All tabs…",
  },
  fr: {
    title: "Onglets", name: (n: number) => `Nom de l’onglet ${n}`, add: "Ajouter un onglet", first: "Ouvert en premier", short: "Nom", inside: "Modifier son contenu",
    hint: "Cliquez sur un onglet de la page pour modifier son contenu.", confirm: (name: string) => `Supprimer ${name} et tout son contenu ?`, drop: "Supprimer l’onglet", all: "Tous les onglets…",
  },
};

export function TabsEditing({ path, node, latest, onChange, onSelect }: {
  path: string; node: DNode; latest: () => Doc | null; onChange: (doc: Doc, select?: string) => void; onSelect: (path: string) => void;
}) {
  const id = useId();
  const { locale } = useText();
  const copy = words[locale === "fr" ? "fr" : "en"];
  const closed = usePaidTools().state !== "open";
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
    <ItemRows rows={tabs.map((tab, index) => ({ node: tab, name: tab.props?.text ?? "", icon: "part", mark: index > 0 && index === firstTab(node) ? copy.first : undefined }))}
      least={1} confirm={copy.confirm} drop={copy.drop}
      onMove={(from, to) => edit((doc) => moveItem(doc, path, from, to))}
      onDuplicate={closed ? undefined : (index) => edit((doc) => copyItem(doc, path, index, "open"))}
      onRemove={(index) => edit((doc) => removeItem(doc, path, index))}
      body={(index) => <>
        <ItemName label={copy.short} full={copy.name(index + 1)} value={tabs[index].props?.text ?? ""} onChange={(name) => edit((doc) => nameItem(doc, path, index, name))} />
        <button type="button" className="small item-row-link" onClick={() => onSelect(`${path}/${index}`)}>{copy.inside}</button>
      </>} />
    {closed ? <PaidNote tool="tabs" /> : <button type="button" onClick={() => edit((doc) => addItem(doc, path, "tab"))}><Icon name="new" size={15} /> {copy.add}</button>}
    <p className="muted small" id={id}>{copy.hint}</p>
    <div className="field">
      <label htmlFor={`${id}-first`}>{copy.first}</label>
      <select id={`${id}-first`} value={firstTab(node)} onChange={(event) => { const index = Number(event.target.value); edit((doc) => openFirst(doc, path, index)); }}>
        {tabs.map((tab, index) => <option key={index} value={index}>{tab.props?.text}</option>)}
      </select>
    </div>
  </fieldset>;
}
