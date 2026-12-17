import { Clipboard } from "@wailsio/runtime";
import { useEffect, useId, useRef, useState } from "react";
import { Desktop, toDoc } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import type { Doc } from "./doc";
import { ToolDialog } from "./ToolDialog";
import type { SaveState } from "./useAutosave";
import * as Writer from "../../bindings/studiora/internal/application/studio/writercheckpoints";

type Copy = {session: string; generation: number};
type Review = {plain: string; design?: Doc | null};
type Existing = {same: boolean; busy: boolean; review: () => void; dismiss: () => void};
const words = {
  en: { found: "Unapplied writing was kept privately on this computer.", open: "Review recovered writing",
    title: "Recovered writing", value: "Recovered text", copy: "Copy text", discard: "Discard private copy",
    empty: "This writing could not be placed safely. You can still copy it.",
    error: "Could not complete the recovery action. The private copy has not been intentionally discarded.",
    show: "Review on canvas", save: "Save recovered writing", held: "The recovered writing is on the canvas. Save to keep it.",
    confirm: "Discard this private copy?", keep: "Keep copy", confirmDiscard: "Confirm discard" },
  fr: { found: "Le texte non appliqué a été conservé sur cet ordinateur.", open: "Relire le texte récupéré",
    title: "Texte récupéré", value: "Texte récupéré", copy: "Copier le texte", discard: "Supprimer la copie privée",
    empty: "Impossible de replacer le texte sans risque. Vous pouvez le copier.",
    error: "L’action a échoué. La copie privée n’a pas été volontairement supprimée.",
    show: "Relire dans la page", save: "Enregistrer le texte récupéré", held: "Le texte récupéré est affiché. Enregistrez pour le conserver.",
    confirm: "Supprimer cette copie privée ?", keep: "Conserver la copie", confirmDiscard: "Confirmer la suppression" },
};

export default function WriterRecoveryNotice({ project, status, legacy, latest, adopt, save }: {
  project?: string; status: SaveState; legacy?: Existing;
  latest: () => Doc | null; adopt: (candidate: Doc, basis: Doc) => boolean; save: () => void;
}) {
  const { locale, text, number } = useText();
  const copy = words[locale === "fr" ? "fr" : "en"];
  const [records, setRecords] = useState<Copy[]>([]);
  const [review, setReview] = useState<{record: Copy; value: Review; basis: Doc}>();
  const [held, setHeld] = useState<Copy>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const field = useId();
  function drop(record: Copy) {
    setRecords(prev => prev.filter(r => r.session !== record.session || r.generation !== record.generation));
  }

  useEffect(() => {
    let active = true;
    setRecords([]);
    setReview(undefined);
    setHeld(undefined);
    if (project) void Desktop.Shell().then(async info => {
      if (info.browser || !info.nativeWriter || !active) return;
      const result = await Writer.List(project);
      if (active && Array.isArray(result)) setRecords(result);
    }).catch(() => {});
    return () => { active = false; };
  }, [project]);

  useEffect(() => {
    if (!project || !held || status !== "saved") return;
    let active = true;
    void Writer.FinishApplied(project, held.session, held.generation).then(() => {
      if (active) { drop(held); setHeld(undefined); }
    }).catch(() => {
      // An unrelated or failed save must leave the private copy intact.
      if (active) { setHeld(undefined); setFailed(true); }
    });
    return () => { active = false; };
  }, [held, project, status]);

  const open = async (record: Copy) => {
    const basis = latest();
    if (!project || !basis || status !== "saved" || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const value = await Writer.Review(project, record.session, record.generation);
      if (!value || typeof value.plain !== "string") throw Error("no copy");
      setReview({ record, value: { plain: value.plain, design: toDoc(value.design) }, basis });
    } catch { setFailed(true); }
    finally { setBusy(false); }
  };
  const close = () => { setReview(undefined); setConfirm(false); setFailed(false); };
  const remove = async () => {
    if (!review || !project || busy) return;
    setBusy(true);
    try {
      await Writer.Discard(project, review.record.session, review.record.generation);
      drop(review.record);
      close();
    } catch { setFailed(true); }
    finally { setBusy(false); }
  };
  return <>
    {legacy && <div className="banner warn strip">
      <span role="status">{text(legacy.same ? "studio.interruptedCopyFound" : "studio.interruptedCopyNewerSaved")}</span>
      <button type="button" className="link" disabled={legacy.busy} onClick={legacy.review}>{text("studio.reviewInterrupted")}</button>
      <button type="button" className="link" onClick={legacy.dismiss}>{text("studio.dismissInterrupted")}</button>
    </div>}
    {!legacy && (held || records.length > 0 || failed) && <div className="banner warn strip">
      <span role="status">{failed ? copy.error : held ? copy.held : copy.found}</span>
      {held ? <button type="button" className="link" disabled={status !== "recovered"} onClick={save}>{copy.save}</button> :
        records.map((record,index) => <button type="button" className="link" disabled={status !== "saved" || busy}
          key={record.session} onClick={() => void open(record)}>
          {records.length === 1 ? copy.open : `${copy.open} ${number.format(index + 1)}`}
        </button>)}
    </div>}
    {review && <ToolDialog title={confirm ? copy.confirm : copy.title} icon="bold" size="compact" focusId={confirm ? `${field}-keep` : field}
      onClose={close} actions={confirm ? <>
        <button type="button" id={`${field}-keep`} onClick={() => setConfirm(false)}>{copy.keep}</button>
        <button type="button" className="danger" disabled={busy} onClick={() => void remove()}>{copy.confirmDiscard}</button>
      </> : <>
        <button type="button" id={field} onClick={close}>{text("common.cancel")}</button>
        <button type="button" onClick={() => {
          void Clipboard.SetText(review.value.plain).catch(() => { ta.current?.focus(); ta.current?.select(); });
        }}>{copy.copy}</button>
        <button type="button" className="danger" onClick={() => setConfirm(true)}>{copy.discard}</button>
        {review.value.design && <button type="button" className="primary" onClick={() => {
          if (review.value.design && adopt(review.value.design, review.basis)) {
            setHeld(review.record);
            close();
          } else setFailed(true);
        }}>{copy.show}</button>}
      </>}>
      {!confirm && <div className="field">
        <label htmlFor={`${field}-text`}>{copy.value}</label>
        <textarea id={`${field}-text`} ref={ta} readOnly rows={5} value={review.value.plain} />
        {!review.value.design && <p className="muted small">{copy.empty}</p>}
      </div>}
      {failed && <p role="alert">{copy.error}</p>}
    </ToolDialog>}
  </>;
}
