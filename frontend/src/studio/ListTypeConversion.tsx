import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { usePrefs } from "../prefs";
import { getNode, type DNode, type Doc } from "./doc";
import { applyListTypeChange } from "./listTypeEdit";
import { planListTypeChange, type ListKind, type ListTypeRefusal } from "./listTypePlan";
import { ToolDialog } from "./ToolDialog";

// These labels load with the Inspector rather than the startup translation bundle.
const messages = {
  en: {
    launch: "Change list type…", title: "Change list type",
    hint: "Choose a continuous range. The other items keep their type and order.",
    first: "First item", last: "Last item", split: "This creates {count} lists in the same reading order.",
    bullets: "Change to bullets", numbers: "Change to numbers",
    stale: "The list changed. Close this window and select the item again.",
    sample: "Review the sample items before changing only part of the list.",
    "invalid-range": "Choose a valid range in this list.",
    "unrepresentable-start": "This range would change some of the existing numbers. Choose another range.",
    "same-type": "These items already use that list type.",
  },
  fr: {
    launch: "Changer le type de liste…", title: "Changer le type de liste",
    hint: "Choisissez une plage continue. Les autres éléments gardent leur type et leur ordre.",
    first: "Premier élément", last: "Dernier élément", split: "Les {count} listes conservent le même ordre de lecture.",
    bullets: "Convertir en liste à puces", numbers: "Convertir en liste numérotée",
    stale: "La liste a changé. Fermez cette fenêtre et sélectionnez de nouveau l’élément.",
    sample: "Validez les exemples avant de convertir une partie de la liste.",
    "invalid-range": "Choisissez une plage valide dans cette liste.",
    "unrepresentable-start": "Cette plage modifierait certains numéros existants. Choisissez une autre plage.",
    "same-type": "Ces éléments utilisent déjà ce type de liste.",
  },
} as const;

type Refusal = ListTypeRefusal | "stale";
type Opened = { path: string; snapshot: DNode; item: number };

function parsePosition(text: string): number {
  return /^[0-9]+$/.test(text) ? Number(text) - 1 : NaN;
}

export function ListTypeConversion({ path, list, item, doc, latestDoc, onChange }: {
  path: string;
  list: DNode;
  item: number;
  doc: Doc;
  latestDoc: () => Doc | null;
  onChange: (doc: Doc, selected: string) => void;
}) {
  const copy = messages[usePrefs().interfaceLocale === "fr" ? "fr" : "en"];
  const [opened, setOpened] = useState<Opened | null>(null);
  return (
    <div className="field">
      <button type="button" className="btn small" onClick={() => setOpened({ path, snapshot: list, item })}>{copy.launch}</button>
      {opened && <ConversionDialog opened={opened} doc={doc} copy={copy}
        onCancel={() => setOpened(null)} latestDoc={latestDoc} onChange={(next, selected) => {
          setOpened(null);
          onChange(next, selected);
        }} />}
    </div>
  );
}

function ConversionDialog({ opened, doc, copy, latestDoc, onCancel, onChange }: {
  opened: Opened;
  doc: Doc;
  copy: typeof messages.en | typeof messages.fr;
  latestDoc: () => Doc | null;
  onCancel: () => void;
  onChange: (doc: Doc, selected: string) => void;
}) {
  const { text, number } = useText();
  const id = useId();
  const [first, setFirst] = useState(String(opened.item + 1));
  const [last, setLast] = useState(String(opened.item + 1));
  const [rejected, setRejected] = useState<Refusal | null>(null);
  const items = opened.snapshot.children ?? [];
  const kind: ListKind = opened.snapshot.props?.ordered === "true" ? "bullets" : "numbers";
  const range = { first: parsePosition(first), last: parsePosition(last), picked: opened.item, kind };
  const plan = planListTypeChange(opened.snapshot, range);
  const fresh = getNode(doc, opened.path) === opened.snapshot;
  const reason = !fresh ? "stale" : rejected ?? (plan.ok ? null : plan.reason);
  const apply = () => {
    if (reason) return;
    const current = latestDoc();
    const result = current && applyListTypeChange(current, opened.path, opened.snapshot, range);
    if (result?.ok) onChange(result.doc, result.path);
    else setRejected(result ? result.reason : "stale");
  };
  const preview = (position: number) => {
    const content = items[position]?.props?.text?.trim();
    return content ? `${number.format(position + 1)}. ${content.slice(0, 80)}` : null;
  };
  return (
    <ToolDialog title={copy.title} hint={copy.hint} icon="list" size="compact"
      focusId={`${id}-first`} onClose={onCancel} actions={<>
        <button type="button" onClick={onCancel}>{text("common.cancel")}</button>
        <button type="button" className="primary" disabled={reason !== null} onClick={apply}>{copy[kind]}</button>
      </>}>
      <label className="field compact" htmlFor={`${id}-first`}>
        {copy.first}
        <input id={`${id}-first`} type="number" min={1} max={items.length} step={1} value={first}
          aria-invalid={reason === "invalid-range"} onChange={e => { setFirst(e.target.value); setRejected(null); }} />
      </label>
      {preview(range.first) && <p className="muted small">{preview(range.first)}</p>}
      <label className="field compact" htmlFor={`${id}-last`}>
        {copy.last}
        <input id={`${id}-last`} type="number" min={1} max={items.length} step={1} value={last}
          aria-invalid={reason === "invalid-range"} onChange={e => { setLast(e.target.value); setRejected(null); }} />
      </label>
      {range.first !== range.last && preview(range.last) && <p className="muted small">{preview(range.last)}</p>}
      {reason ? <p role="status" className="small">{copy[reason]}</p> :
        plan.ok && plan.sections.length > 1 && <p role="status" className="muted small">
          {copy.split.replace("{count}", number.format(plan.sections.length))}
        </p>}
    </ToolDialog>
  );
}
