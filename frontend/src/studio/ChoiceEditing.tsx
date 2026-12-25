import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { getNode, parentOf, setProp, type DNode, type Doc } from "./doc";
import { Icon } from "./icons";
import { ItemName, ItemRows } from "./ItemRows";
import { addItem, copyItem, linkNameIssue, linkValueIssue, markedItem, markItem, moveItem, nameItem, removeItem, type LinkWordIssue } from "./namedItems";

const words = {
  en: {
    title: "Options", name: (n: number) => `Name of option ${n}`, add: "Add option", picked: "Picked at first", none: "Nothing", short: "Name",
    confirm: (name: string) => `Remove ${name}?`, drop: "Remove option", all: "All options…",
    linkName: "Name in links", linkValue: "Value in links", hint: "A button can carry the answer to the page it opens. Select the button and turn on “Send the choices made”.",
    example: (query: string) => `The link then ends with ${query}`, same: "Leave empty to send the option’s own words.",
    shape: "Use a word without spaces or accents: letters, digits, - and _.", reserved: "Websites use this word in addresses themselves. Choose another.",
    send: "Send the choices made", sendHint: "The link carries what visitors picked in the same section, so the next page can use it.",
  },
  fr: {
    title: "Options", name: (n: number) => `Nom de l’option ${n}`, add: "Ajouter une option", picked: "Choisie au départ", none: "Aucune", short: "Nom",
    confirm: (name: string) => `Supprimer ${name} ?`, drop: "Supprimer l’option", all: "Toutes les options…",
    linkName: "Nom dans les liens", linkValue: "Valeur dans les liens", hint: "Un bouton peut transmettre la réponse à la page qu’il ouvre. Sélectionnez le bouton et activez « Transmettre les choix ».",
    example: (query: string) => `Le lien se termine alors par ${query}`, same: "Laissez vide pour transmettre le texte de l’option.",
    shape: "Utilisez un mot sans espace ni accent : lettres, chiffres, - et _.", reserved: "Les sites utilisent déjà ce mot dans leurs adresses. Choisissez-en un autre.",
    send: "Transmettre les choix", sendHint: "Le lien transmet ce que les visiteurs ont choisi dans la même section, pour que la page suivante l’utilise.",
  },
};

type Props = { path: string; node: DNode; latest: () => Doc | null; onChange: (doc: Doc, select?: string) => void };

function useEdit({ path, node, latest, onChange }: Props) {
  return (change: (doc: Doc) => Doc | null) => {
    const current = latest();
    if (!current || getNode(current, path)?.type !== node.type) return;
    const next = change(current);
    if (next && next !== current) onChange(next, path);
  };
}

// The design refuses a word that no address can carry, so one that is still
// being typed stays in the field until it is right.
function LinkWord({ label, value, help, check, onChange }: {
  label: string; value: string; help: string; check: (value: string) => LinkWordIssue; onChange: (value: string) => void;
}) {
  const id = useId();
  const { locale } = useText();
  const [draft, setDraft] = useState<string>();
  const issue = draft === undefined ? "" : check(draft);
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="text" spellCheck={false} autoCapitalize="none" value={draft ?? value} aria-invalid={!!issue} aria-describedby={`${id}-help`}
      onChange={(event) => { const next = event.target.value.trim(); setDraft(event.target.value); if (!check(next)) onChange(next); }}
      onBlur={() => setDraft(undefined)} />
    <p className="muted small" id={`${id}-help`} role={issue ? "alert" : undefined}>{issue ? words[locale][issue] : help}</p>
  </div>;
}

export function ChoiceEditing(props: Props & { onSelect: (path: string) => void }) {
  const { path, node } = props;
  const id = useId();
  const { locale } = useText();
  const copy = words[locale];
  const edit = useEdit(props);
  if (node.type === "choice-option") return <>
    <LinkWord label={copy.linkValue} value={node.props?.value ?? ""} help={copy.same} check={linkValueIssue}
      onChange={(value) => edit((doc) => setProp(doc, path, "value", value))} />
    <div className="field"><button type="button" className="small" onClick={() => props.onSelect(parentOf(path))}>{copy.all}</button></div>
  </>;
  const options = node.children ?? [];
  const picked = markedItem(node, "chosen");
  const sample = options[Math.max(0, picked)]?.props;
  const query = `?${new URLSearchParams({ [node.props?.choiceName ?? ""]: sample?.value || sample?.text || "" })}`;
  return <fieldset className="named-items">
    <legend>{copy.title}</legend>
    <ItemRows rows={options.map((option, index) => ({ node: option, name: option.props?.text ?? "", icon: "choice", mark: index === picked ? copy.picked : undefined }))}
      least={2} confirm={copy.confirm} drop={copy.drop}
      onMove={(from, to) => edit((doc) => moveItem(doc, path, from, to))}
      onDuplicate={(index) => edit((doc) => copyItem(doc, path, index, "chosen"))}
      onRemove={(index) => edit((doc) => removeItem(doc, path, index))}
      body={(index) => <>
        <ItemName label={copy.short} full={copy.name(index + 1)} value={options[index].props?.text ?? ""} onChange={(name) => edit((doc) => nameItem(doc, path, index, name))} />
        <LinkWord label={copy.linkValue} value={options[index].props?.value ?? ""} help={copy.same} check={linkValueIssue}
          onChange={(value) => edit((doc) => setProp(doc, `${path}/${index}`, "value", value))} />
      </>} />
    <button type="button" onClick={() => edit((doc) => addItem(doc, path, "choice-option"))}><Icon name="new" size={15} /> {copy.add}</button>
    <div className="field">
      <label htmlFor={`${id}-picked`}>{copy.picked}</label>
      <select id={`${id}-picked`} value={picked} onChange={(event) => { const index = Number(event.target.value); edit((doc) => markItem(doc, path, "chosen", index)); }}>
        <option value={-1}>{copy.none}</option>
        {options.map((option, index) => <option key={index} value={index}>{option.props?.text}</option>)}
      </select>
    </div>
    <LinkWord label={copy.linkName} value={node.props?.choiceName ?? ""} help={copy.example(query)} check={linkNameIssue}
      onChange={(value) => edit((doc) => setProp(doc, path, "choiceName", value))} />
    <p className="muted small">{copy.hint}</p>
  </fieldset>;
}

/** A button's switch to carry the answers along. */
export function SendChoicesField(props: Props) {
  const { locale } = useText();
  const id = useId();
  const edit = useEdit(props);
  return <div className="field compact">
    <label className="section-pricing-check"><input type="checkbox" checked={props.node.props?.sendChoices === "true"} aria-describedby={id}
      onChange={(event) => { const on = event.target.checked; edit((doc) => setProp(doc, props.path, "sendChoices", on ? "true" : "")); }} /> {words[locale].send}</label>
    <p className="muted small" id={id}>{words[locale].sendHint}</p>
  </div>;
}
