import { useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { usePrefs } from "../prefs";
import { getNode, type DNode, type Doc } from "./doc";
import { applyListSort, listSortLanguage } from "./listSortEdit";
import { planListSort } from "./listSortPlan";
import { ToolDialog } from "./ToolDialog";

const labels = {
  en: {
    open: "Sort list A to Z…", title: "Sort list A to Z", apply: "Apply sort",
    hint: "Sort this list only. Links and nested lists stay with their items. Numbers follow the new order.",
    preview: "Order after sorting", blank: "Empty item", more: "{count} more items",
    unchanged: "This list is already in order.",
    stale: "This list or its language changed. Close and open the preview again.",
    sample: "Review the sample items before sorting the list.",
    "missing-label": "Give every formatted item a text label before sorting.",
    "not-list": "Choose an editable list.",
  },
  fr: {
    open: "Trier la liste de A à Z…", title: "Trier la liste de A à Z", apply: "Appliquer le tri",
    hint: "Seule cette liste est triée. Les liens et sous-listes restent avec leurs éléments. Les numéros suivent le nouvel ordre.",
    preview: "Ordre après tri", blank: "Élément vide", more: "{count} autres éléments",
    unchanged: "Cette liste est déjà dans l’ordre.",
    stale: "Cette liste ou sa langue a changé. Fermez puis rouvrez l’aperçu.",
    sample: "Validez les éléments d’exemple avant de trier la liste.",
    "missing-label": "Donnez un libellé à chaque élément mis en forme avant de trier.",
    "not-list": "Choisissez une liste modifiable.",
  },
} as const;

type Props = {
  path: string;
  list: DNode;
  item: number;
  doc: Doc;
  latestDoc: () => Doc | null;
  onChange: (doc: Doc, selected: string) => void;
};

export function ListSort({ path, list, item, doc, latestDoc, onChange }: Props) {
  const { text, number } = useText();
  const copy = labels[usePrefs().interfaceLocale === "fr" ? "fr" : "en"];
  const [opened, setOpened] = useState<{ list: DNode; path: string; language: string; item: number }>();
  const [rejected, setRejected] = useState(false);
  const plan = useMemo(() => opened && planListSort(opened.list, opened.language), [opened]);
  if ((list.children?.length ?? 0) < 2 && !opened) return null;
  const close = () => { setOpened(undefined); setRejected(false); };
  const stale = opened && (rejected || getNode(doc, opened.path) !== opened.list ||
    listSortLanguage(doc, opened.path) !== opened.language);
  const status = stale ? copy.stale : plan && !plan.ok ? copy[plan.reason] :
    plan?.ok && plan.node === opened?.list ? copy.unchanged : "";
  const shown = plan && plan.ok ? plan.node.children?.slice(0, 10) ?? [] : [];
  const hidden = plan && plan.ok ? (plan.node.children?.length ?? 0) - shown.length : 0;
  return <div className="field">
    <button type="button" className="btn small" onClick={() => setOpened({
      list, path, item, language: listSortLanguage(doc, path),
    })}>{copy.open}</button>
    {opened && <ToolDialog title={copy.title} hint={copy.hint} icon="list" size="compact" onClose={close}
      actions={<><button type="button" onClick={close}>{text("common.cancel")}</button>
        <button type="button" className="primary" disabled={!!status || !plan?.ok} onClick={() => {
          const current = latestDoc();
          const result = current && applyListSort(current, opened.path, opened.list, opened.language, opened.item);
          if (!result?.ok) { setRejected(true); return; }
          close();
          if (result.doc !== current) onChange(result.doc, result.path);
        }}>{copy.apply}</button></>}>
      {!!status && <p role="status" className="small">{status}</p>}
      {!!shown.length && <ol aria-label={copy.preview} lang={opened.language}>
        {shown.map((row, i) => <li key={i}><bdi>{row.props?.text?.trim().slice(0, 120) || copy.blank}</bdi></li>)}
      </ol>}
      {hidden > 0 && <p className="muted small">{copy.more.replace("{count}", number.format(hidden))}</p>}
    </ToolDialog>}
  </div>;
}
