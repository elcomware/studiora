import "./card-filter.css";
import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { PaidNote } from "./PaidNote";
import { usePaidTools } from "./paidTools";
import { acceptsFilterLabels, canFilterCards, elementWords, filterGroupOf, filterLabels, setCardFilter, setFilterLabels, usedFilterLabels } from "./cardFilter";
import { getNode, setProp, type DNode, type Doc } from "./doc";

const words = {
  en: {
    title: "Let visitors filter these",
    hint: "Adds a row of buttons above the elements. Works on the published site; here the buttons are only shown.",
    all: "First button", allHint: "Shows everything. Empty uses the page language: All.",
    each: "Labels for each element", eachHint: "Separate labels with commas. Elements without a label always stay visible.",
    few: "Give the elements at least two different labels to show the buttons.",
    label: "Filter labels", labelHint: "Visitors find this element with these buttons. Separate labels with commas.",
    bad: "Use at most 8 labels of 40 characters.", add: "Add label", element: "Element",
  },
  fr: {
    title: "Laisser les visiteurs filtrer",
    hint: "Ajoute une rangée de boutons au-dessus des éléments. Actif sur le site publié ; ici, les boutons sont seulement affichés.",
    all: "Premier bouton", allHint: "Affiche tout. Vide : le mot suit la langue de la page (Tout).",
    each: "Étiquettes de chaque élément", eachHint: "Séparez les étiquettes par des virgules. Les éléments sans étiquette restent toujours visibles.",
    few: "Donnez au moins deux étiquettes différentes aux éléments pour afficher les boutons.",
    label: "Étiquettes de filtre", labelHint: "Les visiteurs trouvent cet élément avec ces boutons. Séparez les étiquettes par des virgules.",
    bad: "Au plus 8 étiquettes de 40 caractères.", add: "Ajouter l’étiquette", element: "Élément",
  },
};
type Copy = typeof words.en;

// Typing stays in the field until the person leaves it: a half-written label
// must not become a button.
function LabelsField({ name, value, suggestions, copy, hint, onChange }: {
  name: string; value: string; suggestions: string[]; copy: Copy; hint?: string; onChange: (value: string) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string>();
  const shown = draft ?? value;
  const bad = !acceptsFilterLabels(shown);
  const current = filterLabels(shown);
  const commit = (next: string) => {
    if (!acceptsFilterLabels(next)) return;
    setDraft(undefined);
    if (filterLabels(next).join(", ") !== value) onChange(next);
  };
  return <div className="field">
    <label htmlFor={id}>{name}</label>
    <input id={id} type="text" value={shown} aria-invalid={bad || undefined} aria-describedby={bad || hint ? `${id}-hint` : undefined}
      onChange={event => setDraft(event.target.value)} onBlur={() => draft !== undefined && commit(draft)}
      onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); commit(shown); } }} />
    {suggestions.some(label => !current.includes(label)) && <div className="card-filter-suggestions">
      {suggestions.filter(label => !current.includes(label)).map(label =>
        <button key={label} type="button" className="small" aria-label={`${copy.add}: ${label} (${name})`} disabled={bad || current.length >= 8}
          onMouseDown={event => event.preventDefault()} onClick={() => commit([...current, label].join(", "))}>+ {label}</button>)}
    </div>}
    {(bad || hint) && <p className="muted small" id={`${id}-hint`} role={bad ? "alert" : undefined}>{bad ? copy.bad : hint}</p>}
  </div>;
}

export function CardFilterFields({ doc, path, node, latest, onChange }: {
  doc: Doc; path: string; node: DNode; latest: () => Doc | null; onChange: (doc: Doc) => void;
}) {
  const id = useId();
  const { locale } = useText();
  const copy = words[locale === "fr" ? "fr" : "en"];
  const tools = usePaidTools(), closed = tools.state !== "open";
  const owner = filterGroupOf(doc, path);
  const on = node.props?.filterCards === "true";
  const used = usedFilterLabels(node);
  const edit = (change: (doc: Doc) => Doc) => {
    const current = latest();
    if (!current || getNode(current, path)?.type !== node.type) return;
    const next = change(current);
    if (next !== current) onChange(next);
  };
  return <>
    {owner && !closed && <LabelsField key={path} name={copy.label} value={node.props?.filterLabels ?? ""} suggestions={usedFilterLabels(owner)} copy={copy} hint={copy.labelHint}
      onChange={value => edit(current => setFilterLabels(current, path, value))} />}
    {closed && !on && canFilterCards(node) && !!node.children?.length && <PaidNote tool="filters">{copy.title}</PaidNote>}
    {(on || !closed && canFilterCards(node) && !!node.children?.length) && <div className="field">
      <label className="section-pricing-check">
        <input type="checkbox" aria-describedby={id} checked={on}
          onChange={event => { const checked = event.target.checked; edit(current => setCardFilter(current, path, checked)); }} />
        {copy.title}
      </label>
      <p className="muted small" id={id}>{on && used.length < 2 ? copy.few : copy.hint}</p>
    </div>}
    {on && closed && <PaidNote tool="filters" />}
    {on && !closed && <>
      <div className="field">
        <label htmlFor={`${id}-all`}>{copy.all}</label>
        <input id={`${id}-all`} type="text" maxLength={40} value={node.props?.filterAll ?? ""} aria-describedby={`${id}-all-hint`}
          onChange={event => { const value = event.target.value; edit(current => setProp(current, path, "filterAll", value.trimStart())); }} />
        <p className="muted small" id={`${id}-all-hint`}>{copy.allHint}</p>
      </div>
      <fieldset className="card-filter-elements">
        <legend>{copy.each}</legend>
        <p className="muted small">{copy.eachHint}</p>
        {node.children?.map((child, index) => <LabelsField key={`${path}/${index}`} name={elementWords(child).slice(0, 60) || `${copy.element} ${index + 1}`}
          value={child.props?.filterLabels ?? ""} suggestions={used} copy={copy}
          onChange={value => edit(current => setFilterLabels(current, `${path}/${index}`, value))} />)}
      </fieldset>
    </>}
  </>;
}
