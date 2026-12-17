import { useId, useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ToolDialog } from "./ToolDialog";
import { commitColumnWidths, copiedColumnWidths, distributedWidths, planColumnDistribution } from "./columnDistribution";
import { getNode, sameNode, type Doc } from "./doc";

const copyLabels = {
  en: {
    title: "Copy column width",
    hint: "Copy one exact percentage to other columns in this row.",
    source: "Copy from",
    pickSource: "Choose a column",
    targets: "Copy to",
    balance: "Adjust the other column widths to keep the row full",
    overflow: "This width cannot fit those columns. Choose a narrower source or fewer destinations.",
    same: "The selected columns already use this width.",
    preview: "Widths that will change:",
    apply: "Copy width",
  },
  fr: {
    title: "Copier la largeur d’une colonne",
    hint: "Copiez un pourcentage exact vers les autres colonnes de cette rangée.",
    source: "Copier depuis",
    pickSource: "Choisir une colonne",
    targets: "Copier vers",
    balance: "Ajuster la largeur des autres colonnes pour garder la rangée pleine",
    overflow: "Cette largeur ne peut pas convenir à ces colonnes. Choisissez une source plus étroite ou moins de destinations.",
    same: "Les colonnes sélectionnées ont déjà cette largeur.",
    preview: "Largeurs qui seront modifiées :",
    apply: "Copier la largeur",
  },
} as const;

export type ColumnWidthMode = "distribute" | "copy";
export type ColumnWidthRequest = { doc: Doc; path: string; mode: ColumnWidthMode };

export function ColumnDistributionDialog({ request, current, latest, onCancel, onCommit }: {
  request: ColumnWidthRequest; current: Doc; latest: () => Doc | null;
  onCancel: () => void; onCommit: (doc: Doc, path: string) => void;
}) {
  const id = useId(), { text, number } = useText();
  const [selected, setSelected] = useState<number[]>([]);
  const [source, setSource] = useState(-1);
  const [balance, setBalance] = useState(false);
  const [rejected, setRejected] = useState(false);
  const { doc, path, mode } = request;
  const copy = mode === "copy";
  const copyText = copyLabels[number.resolvedOptions().locale.startsWith("fr") ? "fr" : "en"];
  const plan = useMemo(() => planColumnDistribution(doc, path), [doc, path]);
  const stale = rejected || !!plan && !sameNode(getNode(current, path), plan.original);
  const evaluateCopy = plan && copy ? copiedColumnWidths(plan, source, selected, balance) : null;
  const widths = !plan ? null : copy ? (evaluateCopy?.kind === "ready" ? evaluateCopy.widths : null) :
    distributedWidths(plan, selected);
  const percentage = new Intl.NumberFormat(number.resolvedOptions().locale, { style: "percent", maximumFractionDigits: 3 });
  const label = (value: number, index: number) => text("columnDistribution.numbered", {
    column: number.format(index + 1), width: percentage.format(value / 100_000),
  });
  const apply = () => {
    if (!plan || stale || !widths) return;
    const live = latest(), now = live && planColumnDistribution(live, path);
    if (!live || !now || !sameNode(now.original, plan.original)) { setRejected(true); return; }
    onCommit(commitColumnWidths(live, now, widths), path);
  };
  return <ToolDialog title={copy ? copyText.title : text("columnDistribution.title")}
    hint={copy ? copyText.hint : text("columnDistribution.hint")} size="compact"
    icon="columns" focusId={`${id}-cancel`} onClose={onCancel} actions={<>
      <button id={`${id}-cancel`} type="button" onClick={onCancel}>{text("common.cancel")}</button>
      <button type="button" className="primary" disabled={stale || !widths} onClick={apply}>
        {copy ? copyText.apply : text("columnDistribution.apply")}
      </button>
    </>}>
    {stale ? <p role="alert">{text("inspector.mergeColumnsStale")}</p> : !plan ?
      <p>{text("columnDistribution.unsupported")}</p> : <>
      {copy && <label className="field compact" htmlFor={`${id}-source`}>
        {copyText.source}
        <select id={`${id}-source`} value={String(source)} onChange={event => {
          const next = Number(event.target.value);
          setSource(next); setSelected(values => values.filter(i => i !== next)); setBalance(false);
        }}>
          <option value="-1">{copyText.pickSource}</option>
          {plan.widths.map((value, index) => <option key={index} value={index}>{label(value, index)}</option>)}
        </select>
      </label>}
      <fieldset className="choices" disabled={copy && source < 0}>
        <legend>{copy ? copyText.targets : text("columnDistribution.pick")}</legend>
        {plan.widths.map((value, index) => <label className="choice" key={index}>
          <input type="checkbox" checked={selected.includes(index)} disabled={copy && source === index} onChange={event => {
            setSelected(event.target.checked ? [...selected, index] : selected.filter(value => value !== index));
            setBalance(false);
          }} />
          {label(value, index)}
        </label>)}
      </fieldset>
      {copy && (evaluateCopy?.kind === "balance" || balance) &&
        <label className="choice">
          <input type="checkbox" checked={balance} onChange={e => setBalance(e.target.checked)} />
          {copyText.balance}
        </label>}
      {evaluateCopy?.kind === "overflow" && <p role="status">{copyText.overflow}</p>}
      {evaluateCopy?.kind === "same" && <p role="status">{copyText.same}</p>}
      {copy && widths && <div role="status">
        <p>{copyText.preview}</p>
        <ul>{widths.flatMap((value, i) => value === plan.widths[i] ? [] : [<li key={i}>{label(value, i)}</li>])}</ul>
      </div>}
    </>}
  </ToolDialog>;
}

export default ColumnDistributionDialog;
