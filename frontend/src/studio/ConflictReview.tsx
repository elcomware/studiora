import { useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { Doc } from "./doc";
import { ToolDialog } from "./ToolDialog";

function Snapshot(props: { label: string; doc: Doc }) {
  const { number, text } = useText();
  const [show, setShow] = useState(false);
  return (
    <section aria-label={props.label}>
      <h3>{props.label} · {number.format(props.doc.revision)}</h3>
      <ul>{props.doc.pages?.map((p) => <li key={p.id}>{p.title}</li>)}</ul>
      <details onToggle={(event) => setShow(event.currentTarget.open)}>
        <summary>{text("studio.conflictDetails")}</summary>
        {show && <pre style={{ maxHeight: "12rem", overflow: "auto", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{JSON.stringify(props.doc, null, 2)}</pre>}
      </details>
    </section>
  );
}

export default function ConflictReview(props: {
  local: Doc;
  remote: Doc;
  busy: boolean;
  message: string;
  onUseSaved: () => void;
  onUseMine: () => void;
  onClose: () => void;
}) {
  const { text } = useText();
  return (
    <ToolDialog title={text("studio.conflictTitle")} hint={text("studio.conflictHint")} icon="file"
      onClose={props.onClose} actions={<>
        <button className="btn" type="button" onClick={props.onUseSaved} disabled={props.busy}>{text("studio.conflictUseSaved")}</button>
        <button className="btn primary" type="button" onClick={props.onUseMine} disabled={props.busy}>{text("studio.conflictUseMine")}</button>
      </>}>
      {props.message && <p className="banner error" role="alert">{props.message}</p>}
      <Snapshot label={text("studio.conflictLocal")} doc={props.local} />
      <Snapshot label={text("studio.conflictSaved")} doc={props.remote} />
    </ToolDialog>
  );
}
