import { useId, useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ToolDialog } from "./ToolDialog";
import { htmlList, pastedListNode, plainList } from "./listPaste";
import type { DNode } from "./doc";

const copy = {
  en: { title: "Paste list", hint: "Paste a copied list to preview it before inserting.", source: "Copied list",
    insert: "Insert list", fallback: "Use plain text", unavailable: "This HTML layout is not supported.",
    tooLarge: "This list is too large. Put fewer items on the clipboard.",
    badPlain: "Paste a list with bullets or consecutive numbers, one item per line.",
    empty: "Paste an ordered or bulleted list.", status: "List preview", native: "Native list",
    plain: "Plain text list", itemCount: "items", failed: "The list cannot be inserted here.",
    stale: "The insertion point changed. Reopen this dialog from the intended page." },
  fr: { title: "Coller une liste", hint: "Collez une liste pour la vérifier avant de l’insérer.", source: "Liste copiée",
    insert: "Insérer la liste", fallback: "Utiliser le texte brut", unavailable: "Cette structure HTML n’est pas prise en charge.",
    tooLarge: "Cette liste est trop volumineuse. Copiez moins d’éléments.",
    badPlain: "Collez une liste à puces ou numérotée sans saut, un élément par ligne.",
    empty: "Collez une liste numérotée ou à puces.", status: "Aperçu de la liste", native: "Liste native",
    plain: "Liste en texte brut", itemCount: "éléments", failed: "Impossible d’insérer la liste ici.",
    stale: "Le point d’insertion a changé. Rouvrez cette fenêtre depuis la page voulue." },
} as const;

export default function ListPasteDialog({ stale, onClose, onInsert }: {
  stale: boolean; onClose: () => void; onInsert: (node: DNode) => boolean;
}) {
  const id = useId();
  const { locale, number, text } = useText();
  const label = copy[locale];
  const [raw, setRaw] = useState("");
  const [html, setHTML] = useState("");
  const [plain, setPlain] = useState(false);
  const [tooLarge, setTooLarge] = useState(false);
  const [failed, setFailed] = useState(false);
  const input = useMemo(() => plainList(raw), [raw]);
  const typed = useMemo(() => html ? htmlList(document, html) : null, [html]);
  const chosen = !plain && typed ? typed : input;
  const hasList = chosen.ok && !tooLarge;
  const canInsert = hasList && !stale;
  const summary = stale ? label.stale : failed ? label.failed : tooLarge ? label.tooLarge
    : hasList && chosen.ok ? `${typed?.ok && !plain ? label.native : label.plain}: ${number.format(chosen.itemCount)} ${label.itemCount}`
    : typed && !plain ? label.unavailable : !raw ? label.empty : label.badPlain;
  const keep = (value: string, markup = "") => {
    const limit = 65536;
    const oversize = value.length > limit || markup.length > limit ||
      new TextEncoder().encode(value).length > limit || new TextEncoder().encode(markup).length > limit;
    setTooLarge(oversize);
    setRaw(value.slice(0, limit));
    setHTML(oversize ? "" : markup);
    setFailed(false);
    setPlain(false);
  };
  const preview: { text: string; depth: number }[] = [];
  if (chosen.ok) {
    const show = (list: typeof chosen.list, depth: number) => {
      for (const item of list.items) {
        if (preview.length === 8) return;
        preview.push({ text: item.text, depth });
        if (item.sublist) show(item.sublist, depth + 1);
      }
    };
    show(chosen.list, 0);
  }
  return <ToolDialog title={label.title} hint={label.hint} icon="list" size="compact"
    focusId={`${id}-list`} onClose={onClose} actions={<>
      <button type="button" onClick={onClose}>{text("common.cancel")}</button>
      <button type="button" className="primary" disabled={!canInsert} onClick={() => {
        if (chosen.ok && canInsert) setFailed(!onInsert(pastedListNode(chosen.list)));
      }}>{label.insert}</button>
    </>}>
    <label className="field compact" htmlFor={`${id}-list`}>{label.source}
      <textarea id={`${id}-list`} rows={4} maxLength={65536} spellCheck={false}
        value={raw} aria-describedby={`${id}-status`} onChange={event => keep(event.target.value)}
        onPaste={event => {
          event.preventDefault();
          keep(event.clipboardData.getData("text/plain"), event.clipboardData.getData("text/html"));
        }} />
    </label>
    <p className="muted small" id={`${id}-status`} role="status">{summary}</p>
    {typed && !typed.ok && !plain && input.ok && !tooLarge &&
      <button type="button" onClick={() => setPlain(true)}>{label.fallback}</button>}
    {hasList && <ul aria-label={label.status}>
      {preview.map((item, index) => <li key={index} style={{ marginInlineStart: `${item.depth}em` }}>{item.text.trim()}</li>)}
    </ul>}
  </ToolDialog>;
}
