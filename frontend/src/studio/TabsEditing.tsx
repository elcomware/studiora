import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { getNode, parentOf, type DNode, type Doc } from "./doc";
import { Icon } from "./icons";
import { addTab, firstTab, moveTab, nameTab, openFirst, removeTab } from "./tabsAuthoring";
import "./tabs-editing.css";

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

// A tab must keep a name, so an emptied field goes back to the last one.
function NameField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState<string>();
  return <input type="text" aria-label={label} value={draft ?? value}
    onChange={(event) => { setDraft(event.target.value); if (event.target.value.trim()) onChange(event.target.value); }}
    onBlur={() => setDraft(undefined)} />;
}

export function TabsEditing({ path, node, latest, onChange, onSelect }: {
  path: string; node: DNode; latest: () => Doc | null; onChange: (doc: Doc, select?: string) => void; onSelect: (path: string) => void;
}) {
  const id = useId();
  const { locale } = useText();
  const copy = words[locale === "fr" ? "fr" : "en"];
  const [asking, setAsking] = useState<DNode>();
  if (node.type === "tab") return <div className="field"><button type="button" className="small" onClick={() => onSelect(parentOf(path))}>{copy.all}</button></div>;
  const tabs = node.children ?? [];
  const edit = (change: (doc: Doc) => Doc | null) => {
    const current = latest();
    if (!current || getNode(current, path)?.type !== "tabs") return;
    const next = change(current);
    if (next && next !== current) onChange(next, path);
  };
  return <fieldset className="tabs-editing" aria-describedby={id}>
    <legend>{copy.title}</legend>
    <ol>
      {tabs.map((tab, index) => {
        const name = tab.props?.text ?? "";
        return <li key={index} className="field">
          <NameField label={copy.name(index + 1)} value={name} onChange={(value) => edit((doc) => nameTab(doc, path, index, value))} />
          <button type="button" className="small" aria-label={copy.earlier(name)} title={copy.earlier(name)} disabled={index === 0}
            onClick={() => edit((doc) => moveTab(doc, path, index, -1))}><Icon name="up" size={14} /></button>
          <button type="button" className="small" aria-label={copy.later(name)} title={copy.later(name)} disabled={index + 1 === tabs.length}
            onClick={() => edit((doc) => moveTab(doc, path, index, 1))}><Icon name="down" size={14} /></button>
          <button type="button" className="small" aria-label={copy.remove(name)} title={copy.remove(name)} disabled={tabs.length < 2}
            onClick={() => tab.children?.length ? setAsking(tab) : edit((doc) => removeTab(doc, path, index))}><Icon name="trash" size={14} /></button>
          {asking === tab && <div className="tabs-editing-ask" role="group" aria-label={copy.confirm(name)}>
            <p>{copy.confirm(name)}</p>
            <button type="button" className="small" autoFocus onClick={() => setAsking(undefined)}>{copy.keep}</button>
            <button type="button" className="small danger" onClick={() => { setAsking(undefined); edit((doc) => removeTab(doc, path, index)); }}>{copy.drop}</button>
          </div>}
        </li>;
      })}
    </ol>
    <button type="button" onClick={() => edit((doc) => addTab(doc, path))}><Icon name="new" size={15} /> {copy.add}</button>
    <p className="muted small" id={id}>{copy.hint}</p>
    <div className="field">
      <label htmlFor={`${id}-first`}>{copy.first}</label>
      <select id={`${id}-first`} value={firstTab(node)} onChange={(event) => { const index = Number(event.target.value); edit((doc) => openFirst(doc, path, index)); }}>
        {tabs.map((tab, index) => <option key={index} value={index}>{tab.props?.text}</option>)}
      </select>
    </div>
  </fieldset>;
}
